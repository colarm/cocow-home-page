import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import pg from "pg";

const read = path => readFileSync(path, "utf8");
assert.doesNotMatch(read("docker-entrypoint.sh"), /db\s+push|accept-data-loss|migrate\s+deploy/);
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const password = randomUUID();
const id = docker("run", "--rm", "-d", "-p", "127.0.0.1::5432",
  "-e", "POSTGRES_PASSWORD=" + password,
  "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:16-alpine");
try {
  const port = docker("port", id, "5432/tcp").split(":").pop();
  const url = "postgresql://postgres:" + password + "@127.0.0.1:" + port + "/";
  const connect = async name => {
    const db = new pg.Client({ connectionString: url + name });
    await db.connect();
    return db;
  };
  for (let i = 0; i < 60; i++) {
    try {
      const admin = await connect("postgres");
      await admin.query("CREATE DATABASE baseline");
      await admin.query("CREATE DATABASE legacy");
      await admin.query("CREATE DATABASE fresh");
      await admin.end();
      break;
    } catch (error) {
      if (i === 59) throw error;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  const migrate = (...args) => execFileSync(process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", ...args], { stdio: "inherit" });
  const check = () => {
    migrate("status");
    migrate("diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code");
  };
  process.env.DATABASE_URL = url + "fresh";
  migrate("deploy");
  check();
  // Compare the renamed legacy schema with 0001 before recording it as applied.
  const initialSql = read("prisma/migrations/0001_home/migration.sql");
  const baseline = await connect("baseline");
  try {
    await baseline.query(initialSql);
  } finally { await baseline.end(); }
  const schema = name => docker("exec", id, "pg_dump", "-U", "postgres",
    "--schema-only", "--no-owner", "--no-privileges", name)
    .split("\n")
    // PostgreSQL generates a different psql restriction token for every dump.
    .filter(line => !/^\\(?:un)?restrict /.test(line))
    .join("\n");

  process.env.DATABASE_URL = url + "legacy";
  const db = await connect("legacy");
  try {
    await db.query(initialSql.replace('"sort_order"', '"order"'));
    await db.query(`
      INSERT INTO local_users(sub,role) VALUES ('a','ADMIN'),('b','VIEWER');
      INSERT INTO categories(id,name,icon,"order") VALUES
        (gen_random_uuid(),'first','i',17),(gen_random_uuid(),'second','j',-3);
      INSERT INTO websites(id,name,url,icon,category_id)
        SELECT gen_random_uuid(),name,'https://example.org','i',id FROM categories;
      INSERT INTO user_websites(id,user_id,website_id,display_order,is_pinned)
        SELECT gen_random_uuid(),'a',id,8,true FROM websites;
    `);
    const snapshot = async () => {
      const rows = {};
      for (const table of ["categories", "websites", "user_websites", "local_users"]) {
        const key = table === "local_users" ? "sub" : "id";
        rows[table] = (await db.query(
          `SELECT row_to_json(t) AS data FROM ${table} t ORDER BY ${key}`
        )).rows.map(row => row.data);
      }
      return rows;
    };
    const expected = await snapshot();
    expected.categories = expected.categories.map(({ order, ...row }) => ({
      ...row, sort_order: order,
    }));
    await db.query(read("prisma/legacy-rename.sql"));
    assert.equal(schema("legacy"), schema("baseline"));
    assert.deepEqual(await snapshot(), expected);
    migrate("resolve", "--applied", "0001_home");
    migrate("deploy");
    check();

    // 0002 preserves all existing values and initializes only users with links.
    const linked = new Set(expected.user_websites.map(row => row.user_id));
    for (const site of expected.websites) site.owner_id = null;
    for (const user of expected.local_users) user.websites_initialized = linked.has(user.sub);
    assert.deepEqual(await snapshot(), expected);
    const api = await import("../dist/category/category.service.js");
    const home = await import("../dist/home/home.service.js");
    const { default: prisma } = await import("../dist/prisma.js");
    try {
      const item = await api.createCategory({ name: "new", icon: "x", sortOrder: 12 });
      await api.updateCategory(item.id, { sortOrder: 5 });
      for (const list of [api.listCategories, home.fetchCategories])
        assert.deepEqual((await list()).map(c => c.sortOrder), [-3,5,17]);
    } finally { await prisma.$disconnect(); }
    console.log("PASS: fresh deploy, legacy baseline, four tables, API sorting");
  } finally { await db.end(); }
} finally { docker("rm", "-f", "-v", id); }
