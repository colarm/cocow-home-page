#!/usr/bin/env bash
set -euo pipefail
umask 077
release=${1:?Missing release}
[[ $release =~ ^[0-9a-f]{40}-[0-9]+-[0-9]+$ ]] || exit 2
# Only docker load may consume the archive streamed over SSH.
exec 3<&0
exec </dev/null
state="$HOME/.local/state/cocow"
mkdir -p "$state"
exec 9>"$state/deploy.lock"
flock -w 600 9
cd "$HOME/cocow-home-page"
test -s docker-compose.yml || { echo "Missing $PWD/docker-compose.yml" >&2; exit 1; }
root=$(docker info --format '{{.DockerRootDir}}')
available=$(df -B1 --output=avail "$root" | tail -1)
(( available >= 2147483648 )) || { echo 'Less than 2 GiB available for Docker' >&2; exit 1; }
test -s .env || { echo "Missing $PWD/.env" >&2; exit 1; }
candidate=$(mktemp "$state/home.XXXXXXXX")
trap 'rm -f "$candidate"' EXIT
cat > "$candidate" <<EOF
services:
  cocow-api:
    image: cocow/api:$release

  cocow-web:
    image: cocow/web:$release
    healthcheck:
      test: ["CMD", "node", "-e", "Promise.all(['http://127.0.0.1:8080/', 'http://cocow-api:3001/api/v1/home/categories'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error()})).then(()=>process.exit(0),()=>process.exit(1))"]
      interval: 5s
      timeout: 4s
      retries: 30
      start_period: 20s
EOF
compose() {
  docker compose -f docker-compose.yml -f "$candidate" "$@"
}
compose config --quiet
db=$(compose ps -q postgres)
test -n "$db" || { echo 'Expected running postgres service' >&2; exit 1; }
volume=$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}' "$db")
[[ $volume == cocow-home-page_postgres_data ]] || { echo 'Unexpected database volume' >&2; exit 1; }
db_check=$(compose exec -T postgres psql -X -U cocow_user -d cocow -At -v ON_ERROR_STOP=1 <<'SQL'
SELECT
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='categories' AND column_name='sort_order' AND data_type='integer') || ':' ||
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='websites' AND column_name='category_id' AND udt_name='uuid') || ':' ||
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='user_websites' AND column_name='user_id' AND character_maximum_length=255) || ':' ||
  (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='local_users' AND column_name='role' AND character_maximum_length=50) || ':' ||
  (SELECT count(*) FROM pg_constraint WHERE conname IN ('websites_category_id_fkey','user_websites_website_id_fkey')) || ':' ||
  COALESCE((SELECT count(*) FROM public._prisma_migrations WHERE migration_name='0001_home' AND finished_at IS NOT NULL AND rolled_back_at IS NULL), -1);
SQL
) || { echo 'Could not verify database schema and migration history' >&2; exit 1; }
[[ $db_check == '1:1:1:1:2:1' ]] || { echo "Database schema or migration history is not the expected baseline: $db_check" >&2; exit 1; }
directory=$(mktemp -d "$state/home-$release.XXXXXXXX")
compose exec -T postgres pg_dump -U cocow_user -d cocow -Fc > "$directory/home.partial"
compose exec -T postgres pg_restore --file=/dev/null < "$directory/home.partial"
mv "$directory/home.partial" "$directory/home.dump"
(cd "$directory" && sha256sum home.dump > SHA256SUMS)
previous=$(cat "$state/home.yaml" 2>/dev/null || true)
if [[ -z $previous ]]; then
  echo 'No previous release is recorded; refusing an unrollbackable database migration.' >&2
  exit 1
fi
docker image load <&3
exec 3<&-
docker image inspect --format '{{.Id}}' "cocow/api:$release" "cocow/web:$release"
compose run --rm -T --no-deps --entrypoint ./node_modules/.bin/prisma cocow-api migrate deploy
if ! compose up -d --no-deps --no-build --pull never --wait --wait-timeout 210 cocow-api cocow-web; then
  echo 'New release failed health checks; restoring previous application release.' >&2
  if [[ -n $previous ]]; then
    rollback=$(mktemp "$state/rollback.XXXXXXXX")
    trap 'rm -f "$candidate" "$rollback"' EXIT
    printf '%s\n' "$previous" > "$rollback"
    docker compose -f docker-compose.yml -f "$rollback" up -d --no-deps --no-build --pull never --wait --wait-timeout 210 cocow-api cocow-web || {
      echo 'Automatic application rollback failed; database backup is retained for recovery.' >&2
      exit 1
    }
  fi
  exit 1
fi
mv "$candidate" "$state/home.yaml"
printf '%s\tready\thome\t%s\n' "$(date -u +%FT%TZ)" "$release" >> "$state/history.tsv"
