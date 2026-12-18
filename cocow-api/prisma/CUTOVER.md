# Home database cutover

Run from cocow-api with locked dependencies. For the synthetic PostgreSQL 16
test use `npm run build && node scripts/verify-migration.mjs`. It uses a new
Docker container and ignores any existing DATABASE_URL. Fresh databases use
only `./node_modules/.bin/prisma migrate deploy`.

## Existing database with categories."order" and no Prisma history

Rehearse on a restored full backup first. Keep writers stopped. Use a POSIX
shell and explicitly set DATABASE_URL to the reviewed database (a libpq URL
without Prisma-only parameters, default public schema). Check the identity
against the intended host and backup. Stop on any mismatch. Record the four
counts and confirm the expected catalog and local accounts with the owner.
Check triggers, views, permissions and other objects outside Prisma separately.

```sh
set -eu
: "${DATABASE_URL:?set the reviewed target explicitly}"
export DATABASE_URL
prisma=./node_modules/.bin/prisma
psql -X "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
SELECT current_database(), current_user, inet_server_addr(), to_regclass('public._prisma_migrations');
SELECT (SELECT count(*) FROM public.categories) categories,
       (SELECT count(*) FROM public.websites) websites,
       (SELECT count(*) FROM public.user_websites) user_websites,
       (SELECT count(*) FROM public.local_users) local_users;
SQL
legacy=$(mktemp -d)
sed 's/@map("sort_order")/@map("order")/' prisma/schema.prisma > "$legacy/schema.prisma"
"$prisma" migrate diff --from-config-datasource --to-schema "$legacy/schema.prisma" --exit-code
```

Proceed only after a clean diff, absent history, confirmed data and verified
rollback backup. Use the same shell. The rename commits separately. If it
succeeds and a later check fails, keep services offline and inspect the
actual schema and history before resuming. Never repeat a successful rename.

```sh
psql -X "$DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/legacy-rename.sql
"$prisma" migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
```

Compare all four tables with the backup, mapping order to sort_order by
category ID. Only on a match, register the existing target schema. Confirm
0001_home is the sole migration in this release.

```sh
"$prisma" migrate resolve --applied 0001_home
"$prisma" migrate status
```

Use the rebuilt API image with the Node-only entrypoint. Never restart an
old image that runs db push. For rollback after registration restore the
verified full backup into a separate database, check it and switch back
with a compatible, safe API build. A reverse rename alone leaves stale history.
