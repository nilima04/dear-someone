#!/usr/bin/env bash
# Runs the whole Dear Someone event on a local Postgres and writes RESULTS.md.
#   ./run.sh            (500 students)
#   ./run.sh 2000       (any number)
# Needs Postgres 14+ and the Python packages in ../matching/requirements.txt.
# Set PSQL if psql needs extra flags, e.g. PSQL="psql -U postgres" ./run.sh
set -euo pipefail
cd "$(dirname "$0")"
N="${1:-500}"
export OUT="${OUT:-/tmp/ds-sim}" DB="${DB:-ds_test}" PSQL="${PSQL:-psql}"
mkdir -p "$OUT"; chmod 777 "$OUT" 2>/dev/null || true
LOG="$OUT/run.log"; : > "$LOG"
run_sql() {
  local out; out="$($PSQL -v ON_ERROR_STOP=1 -v out="$OUT" "$@" 2>&1)" || true
  printf '%s\n' "$out" >> "$LOG"
  if grep -qiE "error|fatal" <<<"$out"; then grep -iE "error|fatal" <<<"$out"; echo "stopped: see $LOG"; exit 1; fi
}

echo "1/6 fresh database with the real schema"
run_sql -d postgres -f stubs.sql
run_sql -d "$DB" -f ../supabase/schema.sql
echo "2/6 $N students sign up and seal"
python3 01_signup.py "$N" | tee -a "$LOG" >/dev/null
run_sql -d "$DB" -f "$OUT/signup.sql"
run_sql -d "$DB" -f 02_before_reveal.sql
echo "3/6 matching"
python3 03_match.py | tee -a "$LOG" >/dev/null
echo "4/6 reveal day: opening the site as every student"
run_sql -d "$DB" -f 04_reveal.sql
echo "5/6 checking what everyone saw"
python3 05_verify.py | tee -a "$LOG" >/dev/null
echo "6/6 hearts, connects, blocks, attacks, deletes"
run_sql -d "$DB" -f 06_after_reveal.sql
python3 report.py "$LOG" RESULTS.md
