#!/usr/bin/env bash
# One command for the whole VPS load test: seeds dummy accounts on the TEST database, runs 150 Rally / Nusantara War
# bots (50 teams x 3 phones, every booth feature, posts, leaderboard) and 30 CP bots (stages 10, 20, 30 submissions),
# records CPU / memory / RAM of every container and of the host the whole time, then writes one Markdown report.
#
#   scripts/load-test-all.sh --env /path/to/test.env --base http://<nplc-contest ip>:3000 --yes [options]
#
# Run it ON the VPS, from a checkout of this repository. Needs docker and openssl; node and pnpm are used from the host
# if installed, otherwise every node step runs in a throwaway node:22 container (same CPU, still measured as "bots").
#
# --env FILE      Env of the TEST stack: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and
#                 SUPABASE_SERVICE_ROLE_KEY of the test Supabase. Never the production one: the script refuses it.
# --base URL      The test site for CP. Default: the nplc-contest container's own address (bypasses the NPM access list).
# --rally-base URL The test site for Rally / Nusantara War. Must run WITHOUT SITE_MODE=contest (the contest site sends
#                 every Rally page to /cp), on the same test database, from an image that has Nusantara War. Default:
#                 the nplc-test-full container, else --base (which then must be a full site).
# --yes           Required. Confirms this is the test stack and that nobody else is sending Judge0 jobs.
# --rally-teams N Default 50 (x --phones 3 = 150 bots).     --phones N     Default 3.
# --cp-stages L   Default 10,20,30.                          --seconds N    Rally/NW play time, default 300.
# --interval N    Sampling interval in seconds, default 2.  --keep         Keep the dummy data afterwards.
# --pr            Commit the report on a new branch and open a PR to staging (needs gh login).
#
# Bots on another machine (cleaner numbers: the VPS only serves, like on contest day):
#   1. On the VPS:    scripts/load-test-all.sh --monitor-only   (samples until Ctrl+C, prints its run folder)
#   2. On the laptop: pnpm load:cp ... --out cp.json   and   pnpm load:nw ... --out nw.json
#   3. Copy cp.json and nw.json into the run folder, then on the VPS:
#                     scripts/load-test-all.sh --report <run folder> [--pr]
#   The phases come from the bots' own start and end times (keep both clocks on NTP).
#
# Dummy accounts get random passwords generated for this run; no real account or password is needed.
# Judge0 is shared with production: the CP stage sends ~60 real judge jobs. Pick a quiet time.

set -euo pipefail

ENV_FILE="" BASE="" RALLY_BASE="" YES=0 RALLY_TEAMS=50 PHONES=3 STATIONS=25 CP_STAGES="10,20,30" SECONDS_PLAY=300 INTERVAL=2 KEEP=0 PR=0 MONITOR_ONLY=0 REPORT_DIR=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) ENV_FILE="$2"; shift 2 ;;
    --base) BASE="${2%/}"; shift 2 ;;
    --rally-base) RALLY_BASE="${2%/}"; shift 2 ;;
    --yes) YES=1; shift ;;
    --rally-teams) RALLY_TEAMS="$2"; shift 2 ;;
    --phones) PHONES="$2"; shift 2 ;;
    --stations) STATIONS="$2"; shift 2 ;;
    --cp-stages) CP_STAGES="$2"; shift 2 ;;
    --seconds) SECONDS_PLAY="$2"; shift 2 ;;
    --interval) INTERVAL="$2"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --pr) PR=1; shift ;;
    --monitor-only) MONITOR_ONLY=1; shift ;;
    --report) REPORT_DIR="${2%/}"; shift 2 ;;
    -h|--help) sed -n 2,31p "$0"; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

die() { echo "ERROR: $*" >&2; exit 1; }
log() { printf '\n[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

# ----- Monitor: docker stats + host CPU/RAM, every $INTERVAL s -----
monitor_docker() {
  while :; do
    local t; t=$(date +%s)
    # docker stats --no-stream itself measures for about 2 s, so it needs no extra sleep.
    docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}},{{.MemPerc}}' 2>/dev/null | sed "s/^/$t,/" >> "$RUN/docker-stats.csv"
  done
}
monitor_host() {
  local prev_idle prev_total prev_wait prev_steal idle total busy span
  read -r _ a b c d e f g h _ < /proc/stat; prev_idle=$((d + e)); prev_total=$((a + b + c + d + e + f + g + h)); prev_wait=$e; prev_steal=$h
  while :; do
    sleep "$INTERVAL"
    read -r _ a b c d e f g h _ < /proc/stat; idle=$((d + e)); total=$((a + b + c + d + e + f + g + h))
    span=$(( (total - prev_total) > 0 ? (total - prev_total) : 1 ))
    busy=$(( (100 * ((total - prev_total) - (idle - prev_idle))) / span ))
    # iowait = waiting for disk; steal = CPU taken by other VMs on the same physical host.
    local iowait=$(( (100 * (e - prev_wait)) / span )) steal=$(( (100 * (h - prev_steal)) / span ))
    prev_idle=$idle; prev_total=$total; prev_wait=$e; prev_steal=$h
    # The bots run on this host too: their own CPU (sum of %CPU over cores) is recorded so the report can tell it apart.
    local bots; bots=$(ps -eo pcpu,args | awk '/scripts\/(nw|cp)-load-test\.mjs/ && !/awk/ {s += $1} END {printf "%.0f", s}')
    echo "$(date +%s),$(cut -d' ' -f1 /proc/loadavg),$busy,$(free -m | awk '/^Mem:/{print $3","$2}'),$bots,$iowait,$steal" >> "$RUN/host.csv"
  done
}

cd "$(dirname "$0")/.."
command -v docker >/dev/null || die "docker is required (for the CPU/memory monitor)."
CORES=$(nproc)
MEM_TOTAL=$(free -m | awk '/^Mem:/{print $2}')
DATE=$(date +%Y-%m-%d)

# Runs node from the host when it is 20+, else in a throwaway node:22 container with the repo mounted.
run_node() {
  if command -v node >/dev/null && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
    node "$@"
  else
    docker run --rm -i -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/app" -w /app node:22 node "$@"
  fi
}

# Commits the report on a new branch from origin/staging in a separate worktree (this checkout is never switched).
open_report_pr() {
  local report="$1" branch wt
  branch="docs/load-test-$(date +%Y%m%d-%H%M)"
  wt=$(mktemp -d)
  git fetch -q origin staging
  git worktree add -q -b "$branch" "$wt" origin/staging
  mkdir -p "$wt/docs/load-test"
  cp "$report" "$wt/$report"
  git -C "$wt" add "$report"
  git -C "$wt" commit -q -m "docs: add VPS load test report $DATE"
  git -C "$wt" push -q -u origin "$branch"
  (cd "$wt" && gh pr create --base staging --head "$branch" --title "docs: VPS load test report $DATE" \
    --body "Load test report: CPU, memory and RAM per container and host, bot response times, and the conclusion. Raw CSV/JSON stay on the server.")
  git worktree remove --force "$wt"
}

if [[ $MONITOR_ONLY -eq 1 ]]; then
  RUN="load-test-runs/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$RUN"
  CP_MAX=$(tr ',' '\n' <<< "$CP_STAGES" | sort -n | tail -1)
  printf '{"date":"%s","cores":%s,"memTotalMiB":%s,"rallyTeams":%s,"phones":%s,"rallyBots":%s,"stations":%s,"cpBots":%s,"cpStages":"%s","interval":%s,"botsElsewhere":true}\n' \
    "$DATE" "$CORES" "$MEM_TOTAL" "$RALLY_TEAMS" "$PHONES" "$((RALLY_TEAMS * PHONES))" "$STATIONS" "$CP_MAX" "$CP_STAGES" "$INTERVAL" > "$RUN/meta.json"
  monitor_docker & MON1=$!
  monitor_host & MON2=$!
  trap 'kill "$MON1" "$MON2" 2>/dev/null; log "Monitor stopped. Copy cp.json and nw.json into $RUN, then run: scripts/load-test-all.sh --report $RUN [--pr]"; exit 0' INT TERM
  log "Monitoring every $INTERVAL s into $RUN. Start the bots on the other machine now; press Ctrl+C when they are done."
  wait
  exit 0
fi

if [[ -n "$REPORT_DIR" ]]; then
  [[ -d "$REPORT_DIR" ]] || die "--report must be a run folder."
  REPORT="docs/load-test/$(basename "$REPORT_DIR").md"
  run_node scripts/load-test-report.mjs --dir "$REPORT_DIR" --out "$REPORT"
  if [[ $PR -eq 1 ]]; then open_report_pr "$REPORT"; fi
  log "Done. Report: $REPORT"
  exit 0
fi
[[ -n "$ENV_FILE" && -r "$ENV_FILE" ]] || die "--env must be a readable env file of the TEST stack."
[[ $YES -eq 1 ]] || die "Pass --yes to confirm this is the test stack and Judge0 is free."
command -v openssl >/dev/null || die "openssl is required."
ENV_FILE=$(realpath "$ENV_FILE")
HOST_NODE=0
if command -v node >/dev/null && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then HOST_NODE=1; fi
if [[ $HOST_NODE -eq 0 ]]; then
  # No node 20+ on the host: run node in a container with the repo mounted. --network host reaches the test containers'
  # addresses like the host does; the env file is mounted read-only at a fixed path.
  node() {
    local args=() a
    for a in "$@"; do args+=("${a/--env-file=$ENV_FILE/--env-file=/run/test.env}"); done
    docker run --rm -i --network host -u "$(id -u):$(id -g)" -e HOME=/tmp \
      -e LOAD_TEST_PASSWORD -e E2E_CP_PASSWORD -e NW_LOAD_PASSWORD \
      -v "$PWD:/app" -v "$ENV_FILE:/run/test.env:ro" -w /app node:22 node "${args[@]}"
  }
  log "node 20+ not found on the host: using the node:22 container"
fi

SUPABASE_URL=$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d '"'"'"' ')
[[ -n "$SUPABASE_URL" ]] || die "NEXT_PUBLIC_SUPABASE_URL is missing in $ENV_FILE."
grep -qE '^SUPABASE_SERVICE_ROLE_KEY=.+' "$ENV_FILE" || die "SUPABASE_SERVICE_ROLE_KEY is missing in $ENV_FILE."
SUPABASE_HOST=$(node -e 'console.log(new URL(process.argv[1]).hostname)' "$SUPABASE_URL")
case "$SUPABASE_HOST" in
  supabase.simawa-imtuc.com|nplc.ciputra.ac.id|nplc.simawa-imtuc.com|*.supabase.co) die "Refusing: $SUPABASE_HOST is production or DEV, not the test database." ;;
esac

if [[ -z "$BASE" ]]; then
  IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' nplc-contest 2>/dev/null | awk '{print $1}')
  [[ -n "$IP" ]] || die "Container nplc-contest not found. Pass --base."
  BASE="http://$IP:3000"
fi
BASE_HOST=$(node -e 'console.log(new URL(process.argv[1]).hostname)' "$BASE")
case "$BASE_HOST" in
  nplc.ciputra.ac.id|nplc.simawa-imtuc.com|nplc14.vercel.app) die "Refusing: $BASE_HOST is not the test site." ;;
esac
curl -s -o /dev/null -m 10 "$BASE/id/login" || die "The test site $BASE does not answer."
if [[ -z "$RALLY_BASE" ]]; then
  IP=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' nplc-test-full 2>/dev/null | awk '{print $1}')
  RALLY_BASE=${IP:+http://$IP:3000}
  RALLY_BASE=${RALLY_BASE:-$BASE}
fi
case "$(node -e 'console.log(new URL(process.argv[1]).hostname)' "$RALLY_BASE")" in
  nplc.ciputra.ac.id|nplc.simawa-imtuc.com|nplc14.vercel.app) die "Refusing: --rally-base is not a test site." ;;
esac
# A contest-mode site answers every Rally page with a redirect to /cp, so the 150 phones would measure nothing.
if curl -s -o /dev/null -m 10 -w '%{redirect_url}' "$RALLY_BASE/id/rally/leaderboard" | grep -q '/id/cp$'; then
  die "$RALLY_BASE runs SITE_MODE=contest. Start a full-mode container of the same image on the test database (e.g. nplc-test-full) and pass --rally-base."
fi

if [[ ! -d node_modules/@supabase/supabase-js ]]; then
  log "Installing dependencies"
  if [[ $HOST_NODE -eq 1 ]] && command -v pnpm >/dev/null; then
    pnpm install --frozen-lockfile
  else
    docker run --rm --network host -u "$(id -u):$(id -g)" -e HOME=/tmp -e COREPACK_HOME=/tmp/corepack \
      -v "$PWD:/app" -w /app node:22 corepack pnpm install --frozen-lockfile
  fi
fi

# Random dummy passwords for this run only.
LOAD_TEST_PASSWORD="Lt-$(openssl rand -hex 12)"
E2E_CP_PASSWORD="Cp-$(openssl rand -hex 12)"
export LOAD_TEST_PASSWORD E2E_CP_PASSWORD NW_LOAD_PASSWORD="$LOAD_TEST_PASSWORD"

RUN="load-test-runs/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$RUN"
REPORT="docs/load-test/$(basename "$RUN").md"
log "Run folder: $RUN  | CP site: $BASE  | Rally site: $RALLY_BASE  | database: $SUPABASE_HOST  | $CORES vCPU, $MEM_TOTAL MiB"

monitor_docker & MON1=$!
monitor_host & MON2=$!

cleanup() {
  kill "$MON1" "$MON2" 2>/dev/null || true
  if [[ $KEEP -eq 0 && -n "${SEEDED:-}" ]]; then
    log "Removing the dummy data"
    # CP first: its reset removes the e2e-cp teams (including 21-30) before their accounts are deleted.
    node --env-file="$ENV_FILE" scripts/seed-cp-contest.mjs --confirm "$SUPABASE_URL" --reset || echo "WARNING: cleanup step failed; dummy data may remain. Rerun it with --reset (see docs/load-test/README.md)." >&2
    node --env-file="$ENV_FILE" scripts/seed-load-test.mjs --confirm "$SUPABASE_URL" --reset || echo "WARNING: cleanup step failed; dummy data may remain. Rerun it with --reset (see docs/load-test/README.md)." >&2
  fi
}
trap cleanup EXIT

phase() { # name, command...
  local name="$1"; shift
  local start; start=$(date +%s)
  log "Phase: $name"
  local status=0
  "$@" || status=$?
  echo "$name,$start,$(date +%s)" >> "$RUN/phases.csv"
  [[ $status -eq 0 ]] || echo "  (phase '$name' ended with status $status; the report still covers it)"
}

phase "idle (baseline)" sleep 30

log "Seeding dummy accounts on the test database"
SEEDED=1
node --env-file="$ENV_FILE" scripts/seed-cp-contest.mjs --confirm "$SUPABASE_URL" --hours 4
node --env-file="$ENV_FILE" scripts/seed-load-test.mjs --confirm "$SUPABASE_URL" --teams "$RALLY_TEAMS"

phase "Rally / Nusantara War ($((RALLY_TEAMS * PHONES)) bots)" \
  node --env-file="$ENV_FILE" scripts/nw-load-test.mjs --base "$RALLY_BASE" --confirm "$RALLY_BASE" --email-domain nplc.test \
  --teams "$RALLY_TEAMS" --phones "$PHONES" --stations "$STATIONS" --every 8 --seconds "$SECONDS_PLAY" --out "$RUN/nw.json"

phase "cooldown" sleep 30

PROBLEM_ID=$(node --env-file="$ENV_FILE" -e '
  const { createClient } = require("@supabase/supabase-js");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  (async () => {
    const { data: c } = await db.from("competitions").select("id").eq("slug", "e2e-cp").single();
    const { data: p } = await db.from("cp_problems").select("id").eq("competition_id", c.id).eq("level", 1).single();
    console.log(p.id);
  })();')
printf 'a, b = map(int, input().split())\nprint(a + b)\n' > "$RUN/solution.py"
CP_MAX=$(tr ',' '\n' <<< "$CP_STAGES" | sort -n | tail -1)

phase "Competitive Programming ($CP_MAX bots)" \
  node --env-file="$ENV_FILE" scripts/cp-load-test.mjs --base "$BASE" --confirm "$BASE" --problem "$PROBLEM_ID" \
  --code "$RUN/solution.py" --language python --kind submit --teams "$CP_STAGES" --gap 20 --out "$RUN/cp.json"

phase "cooldown (end)" sleep 30
kill "$MON1" "$MON2" 2>/dev/null || true

cat > "$RUN/meta.json" <<EOF
{"date":"$DATE","cores":$CORES,"memTotalMiB":$MEM_TOTAL,
 "rallyTeams":$RALLY_TEAMS,"phones":$PHONES,"rallyBots":$((RALLY_TEAMS * PHONES)),"stations":$STATIONS,"cpBots":$CP_MAX,"cpStages":"$CP_STAGES","interval":$INTERVAL}
EOF
node scripts/load-test-report.mjs --dir "$RUN" --out "$REPORT"

# Clean up now, while this checkout still has the seed scripts; the trap only covers a run that stopped early.
cleanup
SEEDED=""

if [[ $PR -eq 1 ]]; then open_report_pr "$REPORT"; fi

log "Done. Report: $REPORT  (raw data: $RUN)"
