#!/usr/bin/env bash
# Tạo lại CSDL test trên Postgres cục bộ rồi nạp:
#   1. supabase/tests/bootstrap.sql  giả lập role, auth, storage của Supabase
#   2. supabase/setup.sql            migrations + seed (sinh bằng `npm run db:bundle`)
# Kết nối qua DATABASE_URL, mặc định postgresql://ford:ford@localhost:5432/ford_test.
set -euo pipefail
cd "$(dirname "$0")/.."

DATABASE_URL="${DATABASE_URL:-postgresql://ford:ford@localhost:5432/ford_test}"
DB_NAME="${DATABASE_URL##*/}"
DB_NAME="${DB_NAME%%\?*}"
MAINT_URL="${DATABASE_URL%/*}/postgres"
export PGOPTIONS='-c client_min_messages=warning'

# Script này XÓA CSDL, nên chỉ chấp nhận CSDL có tên đuôi _test.
case "$DB_NAME" in
  *_test) ;;
  *) echo "Từ chối: CSDL '$DB_NAME' không có đuôi _test." >&2; exit 1 ;;
esac

node scripts/bundle-sql.mjs --check

# Bật cụm Postgres cục bộ nếu đang tắt.
if ! pg_isready -q -d "$MAINT_URL"; then
  echo 'Postgres chưa chạy, đang bật...'
  pg_ctlcluster 16 main start 2>/dev/null || service postgresql start >/dev/null 2>&1 || true
  for _ in $(seq 1 20); do
    pg_isready -q -d "$MAINT_URL" && break
    sleep 0.5
  done
fi

# Tạo role ford (superuser) nếu chưa có. Cần chạy bằng root để `su postgres`.
if [ "$(id -u)" = 0 ] && id postgres >/dev/null 2>&1; then
  if ! (cd / && su postgres -c "psql -tAc \"select 1 from pg_roles where rolname = 'ford'\"") | grep -q 1; then
    (cd / && su postgres -c "psql -q -c \"create role ford login superuser password 'ford'\"")
  fi
fi

psql "$MAINT_URL" -q -v ON_ERROR_STOP=1 \
  -c "drop database if exists \"$DB_NAME\" with (force)" \
  -c "create database \"$DB_NAME\""
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f supabase/tests/bootstrap.sql
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 --single-transaction -f supabase/setup.sql
echo "Đã tạo lại CSDL $DB_NAME."
