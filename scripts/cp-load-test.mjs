// Load test of the CP judge through the real site: seeded DEV teams press Run or Submit at the same moment, in
// stages (e.g. 10, then 30, then 50 teams), and the time to a verdict and every refusal are recorded.
//
//   pnpm load:cp --base https://nplc14.vercel.app --confirm https://nplc14.vercel.app \
//     --problem <cp_problems.id> --code solution.py --language python [--kind submit] [--teams 10,30,50] \
//     [--burst 1] [--gap 20] [--out cp-load.json]
//
// Every judged request runs on the shared SU Judge0, which also serves production. Run it only in a window the
// Koor SU Tech has agreed to. See docs/judge0-errors.md ("Load test").
//
// Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and E2E_CP_PASSWORD in .env.local (the DEV values),
// and the seeded accounts e2e-cp-01 ... @nplc.test (docs/dev-seed-cp.md). No service role key is used.

import { readFile, writeFile } from "node:fs/promises";

const PROD_HOSTS = new Set(["nplc.ciputra.ac.id", "nplc.simawa-imtuc.com"]);
const LANGUAGES = new Set(["cpp", "java", "python"]);
const COOKIE_CHUNK = 3180; // @supabase/ssr MAX_CHUNK_SIZE

const out = (line) => process.stdout.write(`${line}\n`);
const fail = (line) => {
  process.stderr.write(`${line}\n`);
  process.exit(1);
};

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const password = process.env.E2E_CP_PASSWORD;
if (!supabaseUrl || !anonKey) fail("NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set (.env.local).");
if (!password) fail("Set E2E_CP_PASSWORD (the seeded accounts' password) in .env.local.");

const base = (arg("--base") ?? "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) fail("--base must be the site URL, e.g. https://nplc14.vercel.app");
if (PROD_HOSTS.has(new URL(base).hostname)) fail("Refusing to load-test production.");
// The site must be typed twice, so the test never starts against a site by accident.
if ((arg("--confirm") ?? "").replace(/\/+$/, "") !== base) fail(`Refusing to run. Pass --confirm ${base} as well.`);

const kind = arg("--kind") ?? "submit";
if (kind !== "run" && kind !== "submit") fail("--kind must be run or submit.");
const problemId = arg("--problem");
if (!problemId || !/^[0-9a-f-]{36}$/i.test(problemId)) fail("--problem must be the problem's id (Admin → CP → problem URL).");
const language = arg("--language") ?? "python";
if (!LANGUAGES.has(language)) fail("--language must be cpp, java or python.");
const codePath = arg("--code");
if (!codePath) fail("--code must be a source file to send.");
const sourceCode = await readFile(codePath, "utf8");

const stages = (arg("--teams") ?? "10,30,50").split(",").map(Number);
if (stages.some((n) => !Number.isInteger(n) || n < 1 || n > 99)) fail("--teams must be a list like 10,30,50 (1–99 each).");
const burst = Number(arg("--burst") ?? 1);
if (!Number.isInteger(burst) || burst < 1 || burst > 500) fail("--burst must be 1–500 parallel requests per team.");
const gapSeconds = Number(arg("--gap") ?? 20);
if (!Number.isFinite(gapSeconds) || gapSeconds < 0) fail("--gap must be seconds between stages.");
const prefix = arg("--email-prefix") ?? "e2e-cp-";
const domain = arg("--email-domain") ?? "nplc.test";
const outPath = arg("--out") ?? `cp-load-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
const lang = arg("--lang") ?? "id";

const cookieKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;

// The same cookie @supabase/ssr writes after a browser sign-in: "base64-" + base64url(session), chunked if long.
function sessionCookies(session) {
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  if (value.length <= COOKIE_CHUNK) return `${cookieKey}=${value}`;
  const parts = [];
  for (let i = 0; i * COOKIE_CHUNK < value.length; i++) parts.push(`${cookieKey}.${i}=${value.slice(i * COOKIE_CHUNK, (i + 1) * COOKIE_CHUNK)}`);
  return parts.join("; ");
}

async function signIn(email) {
  const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return null;
  return sessionCookies(await res.json());
}

// Server Action ids are build-specific: read them from the contest page's client chunks.
async function findActionId(cookie) {
  const name = kind === "run" ? "runSamples" : "submitSolution";
  const override = arg(kind === "run" ? "--run-action" : "--submit-action");
  if (override) return override;
  const page = await fetch(`${base}/${lang}/cp`, { headers: { cookie } }).then((r) => r.text());
  // Script tags and the RSC payload (lazily loaded chunks, e.g. the editor) both name chunks as static/chunks/….js.
  const chunks = [...new Set([...page.matchAll(/static\/chunks\/[^"'\s\\]+?\.js/g)].map((m) => `/_next/${m[0]}`))];
  const pattern = new RegExp(`"([0-9a-f]{40,})"[^"]{0,300}"${name}"`);
  for (const chunk of chunks) {
    const match = pattern.exec(await fetch(`${base}${chunk}`).then((r) => r.text()));
    if (match) return match[1];
  }
  return fail(`Could not find the ${name} action id on ${base}/${lang}/cp. Pass it with --${kind}-action <id>.`);
}

// Calls the Server Action like the browser does and reads its result row from the RSC response.
async function callAction(actionId, cookie) {
  const started = performance.now();
  try {
    const res = await fetch(`${base}/${lang}/cp`, {
      method: "POST",
      headers: {
        "Next-Action": actionId,
        Accept: "text/x-component",
        "Content-Type": "text/plain;charset=UTF-8",
        Origin: base,
        cookie,
      },
      body: JSON.stringify([{ problemId, language, sourceCode }]),
    });
    const text = await res.text();
    const ms = Math.round(performance.now() - started);
    const row = text
      .split("\n")
      .map((line) => line.replace(/^[0-9a-f]+:/, ""))
      .find((line) => line.startsWith("{") && line.includes('"ok":'));
    if (!row) return { ms, status: res.status, outcome: `http ${res.status}` };
    const result = JSON.parse(row);
    return { ms, status: res.status, outcome: result.ok ? `judged: ${result.data.verdict}` : `refused: ${result.message}` };
  } catch (error) {
    return { ms: Math.round(performance.now() - started), status: 0, outcome: `network: ${error.cause?.code ?? error.message}` };
  }
}

const percentile = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];

const maxTeams = Math.max(...stages);
out(`Signing in ${maxTeams} accounts ${prefix}01 … @${domain}`);
const teams = [];
for (let i = 1; i <= maxTeams; i++) {
  const email = `${prefix}${String(i).padStart(2, "0")}@${domain}`;
  const cookie = await signIn(email);
  if (cookie) teams.push({ email, cookie });
  else out(`  ${email}: sign-in failed, skipped`);
}
// A smaller field would silently turn a 50-team stage into a smaller one (Auth limits sign-ins per IP).
if (teams.length < maxTeams) fail(`Only ${teams.length} of ${maxTeams} accounts signed in. Seed more, or wait out the Auth rate limit.`);
const actionId = await findActionId(teams[0].cookie);
out(`Action ${kind} = ${actionId}. ${teams.length} accounts ready. Judge0 is shared with production: stop with Ctrl+C.`);

const report = { base, kind, problemId, language, burst, startedAt: new Date().toISOString(), stages: [] };
for (const [index, size] of stages.entries()) {
  const group = teams.slice(0, size);
  out(`\nStage ${index + 1}: ${group.length} teams × ${burst} request(s) at once`);
  const started = performance.now();
  const results = await Promise.all(
    group.flatMap((team) => Array.from({ length: burst }, () => callAction(actionId, team.cookie).then((r) => ({ team: team.email, ...r })))),
  );
  const wallMs = Math.round(performance.now() - started);
  const counts = {};
  for (const r of results) counts[r.outcome] = (counts[r.outcome] ?? 0) + 1;
  const judged = results.filter((r) => r.outcome.startsWith("judged")).map((r) => r.ms).sort((a, b) => a - b);
  const stage = {
    teams: group.length,
    requests: results.length,
    wallMs,
    outcomes: counts,
    judgedMs: judged.length ? { p50: percentile(judged, 50), p95: percentile(judged, 95), max: judged.at(-1) } : null,
    results,
  };
  report.stages.push(stage);
  for (const [outcome, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) out(`  ${String(count).padStart(4)}  ${outcome}`);
  if (stage.judgedMs) out(`  time to verdict: p50 ${stage.judgedMs.p50} ms, p95 ${stage.judgedMs.p95} ms, max ${stage.judgedMs.max} ms`);
  out(`  stage took ${wallMs} ms`);
  if (index < stages.length - 1 && gapSeconds > 0) {
    out(`  waiting ${gapSeconds} s (cooldown) before the next stage`);
    await new Promise((resolve) => setTimeout(resolve, gapSeconds * 1000));
  }
}

report.finishedAt = new Date().toISOString();
await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`);
out(`\nLog written to ${outPath}`);
