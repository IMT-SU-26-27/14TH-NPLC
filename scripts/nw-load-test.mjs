// Load test of Nusantara War through the real site: every team's phones, the big screens and the booths open at once.
//
//   pnpm load:nw --base http://localhost:3000 --confirm http://localhost:3000 \
//     [--teams 50] [--phones 3] [--stations 25] [--every 8] [--seconds 60] [--out nw-load.json]
//
// It really plays: booths use every feature (items, team and region attacks, regions, shield, heal, investment, news,
// post claim + save, classic Rally results), phones watch the Rally leaderboard, and one event pays every team.
// scripts/seed-load-test.mjs prepares such a database; scripts/load-test-all.sh runs everything in one go. Use a test database whose round is
// running, and reset the game afterwards. It refuses production.
//
// Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (.env.local) and NW_LOAD_PASSWORD, the password of
// the accounts nw-admin, nw-lo and nw-p1 ... at --email-domain. No service role key is used.
//
// shortcut: booths call the database directly, without the site's Server Action in between; phones and screens load
// the real pages, which is where nearly all the work is.

import { writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const PROD_HOSTS = new Set(["nplc.ciputra.ac.id", "nplc.simawa-imtuc.com", "supabase.simawa-imtuc.com"]);
const COOKIE_CHUNK = 3180; // @supabase/ssr MAX_CHUNK_SIZE
// The same as the pages: useSpreadRefresh(12_000) on phones, 1500 on the big screens.
const PHONE_SPREAD_MS = 12_000;
const SCREEN_SPREAD_MS = 1500;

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
const count = (name, fallback, max) => {
  const value = Number(arg(name) ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) fail(`${name} must be 1–${max}.`);
  return value;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const password = process.env.NW_LOAD_PASSWORD;
if (!supabaseUrl || !anonKey || !password) fail("Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and NW_LOAD_PASSWORD.");
const base = (arg("--base") ?? "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) fail("--base must be the site URL.");
if (PROD_HOSTS.has(new URL(base).hostname) || PROD_HOSTS.has(new URL(supabaseUrl).hostname)) fail("Refusing to load-test production.");
// The site must be typed twice, so the test never starts against a site by accident.
if ((arg("--confirm") ?? "").replace(/\/+$/, "") !== base) fail(`Refusing to run. Pass --confirm ${base} as well.`);
const teamCount = count("--teams", 50, 99);
const phonesPerTeam = count("--phones", 3, 5);
const stationCount = count("--stations", 25, 100);
const everySeconds = count("--every", 8, 600);
const seconds = count("--seconds", 60, 3600);
const domain = arg("--email-domain") ?? "example.invalid";
const cookieKey = `sb-${new URL(supabaseUrl).hostname.split(".")[0]}-auth-token`;

// The same cookie @supabase/ssr writes after a browser sign-in: "base64-" + base64url(session), chunked if long.
function sessionCookies(session) {
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  if (value.length <= COOKIE_CHUNK) return `${cookieKey}=${value}`;
  const parts = [];
  for (let i = 0; i * COOKIE_CHUNK < value.length; i++) parts.push(`${cookieKey}.${i}=${value.slice(i * COOKIE_CHUNK, (i + 1) * COOKIE_CHUNK)}`);
  return parts.join("; ");
}

const newClient = () => createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(name) {
  const db = newClient();
  const { data, error } = await db.auth.signInWithPassword({ email: `${name}@${domain}`, password });
  if (error) fail(`${name}@${domain}: ${error.message}`);
  return { db, cookie: sessionCookies(data.session), token: data.session.access_token };
}

const samples = {};
const errors = {};
const note = (kind, ms) => (samples[kind] ??= []).push(ms);
const noteError = (kind, text) => {
  const key = `${kind}: ${text}`;
  errors[key] = (errors[key] ?? 0) + 1;
};

// What router.refresh() asks for. Next redirects an RSC request without the _rsc parameter.
async function load(kind, path, cookie, first = false) {
  const started = performance.now();
  try {
    const res = await fetch(`${base}/id${path}${first ? "" : "?_rsc"}`, { headers: first ? { cookie } : { cookie, RSC: "1" }, redirect: "manual" });
    await res.text();
    if (res.status !== 200) return noteError(kind, `http ${res.status}`);
    note(kind, performance.now() - started);
  } catch (error) {
    noteError(kind, error.cause?.code ?? error.message);
  }
}

let stopping = false;
// One open page: subscribes like useNwLive and loads again at a random moment after a signal.
async function openScreen({ kind, path, cookie, token, ids, spread, onSignal }) {
  const db = newClient();
  await db.realtime.setAuth(token);
  let timer;
  await load(`${kind} first load`, path, cookie, true);
  await new Promise((resolve) => {
    db.channel(`nw-live:${ids.join(",")}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "nw_live", filter: `id=in.(${ids.join(",")})` }, () => {
        onSignal?.();
        if (stopping) return;
        timer ??= setTimeout(() => {
          timer = undefined;
          void load(`${kind} refresh`, path, cookie);
        }, Math.random() * spread);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
        else if (!stopping) {
          noteError(`${kind} realtime`, status);
          resolve();
        }
      });
  });
  return () => {
    clearTimeout(timer);
    void db.removeAllChannels();
  };
}

// Wall-clock start and end, so a monitor on the VPS can tell which samples belong to this run.
const startedAt = new Date().toISOString();
out(`Signing in ${teamCount} teams, one admin and one LO`);
const [admin, lo] = [await signIn("nw-admin"), await signIn("nw-lo")];
const teams = [];
for (let i = 1; i <= teamCount; i += 10) {
  teams.push(...(await Promise.all(Array.from({ length: Math.min(10, teamCount - i + 1) }, (_, k) => signIn(`nw-p${i + k}`)))));
}
await Promise.all(
  teams.map(async (team) => {
    const { data, error } = await team.db.rpc("nw_my_team");
    if (error || !data) fail(`A team cannot read its page: ${error?.message ?? "not in the game"}`);
    team.id = data.registration_id;
  }),
);
const { data: monitor, error: monitorError } = await admin.db.rpc("nw_monitor");
if (monitorError) fail(monitorError.message);
if (monitor.clock.status !== "running") fail("Start a round first (Admin → Rally Games → Nusantara War).");
const { data: catalog } = await lo.db.rpc("nw_booth_catalog", { p_booth: "item" });
const weapon = catalog.items.find((i) => i.kind === "attack");
const shieldItem = catalog.items.find((i) => i.kind === "shield");
const healItem = catalog.items.find((i) => i.kind === "heal");
const { data: investment } = await lo.db.rpc("nw_booth_catalog", { p_booth: "investment" });
const assets = investment?.assets ?? [];
// Posts of the Rally competition the game belongs to, all assigned to nw-lo by scripts/seed-load-test.mjs.
const { data: game } = await admin.db.from("nw_game").select("competition_id").eq("id", 1).single();
const { data: posts } = game ? await lo.db.from("rally_posts").select("id").eq("competition_id", game.competition_id) : { data: [] };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const key = () => crypto.randomUUID();
const codeOf = new Map();
{
  const { data: attackCatalog } = await lo.db.rpc("nw_booth_catalog", { p_booth: "attack" });
  for (const t of attackCatalog?.teams ?? []) codeOf.set(t.registration_id, t.code);
}

out(`Opening ${teamCount * phonesPerTeam} phones and 2 big screens`);
let eventAt = 0;
const closers = [];
const phones = teams.flatMap((team) => Array.from({ length: phonesPerTeam }, () => team));
for (let i = 0; i < phones.length; i += 25) {
  closers.push(
    ...(await Promise.all(
      phones.slice(i, i + 25).map((team) => {
        let heard = false;
        const onSignal = () => {
          if (!eventAt || heard) return;
          heard = true;
          note("event reaches a phone", performance.now() - eventAt);
        };
        return openScreen({ kind: "phone", path: "/nusantara-war", cookie: team.cookie, token: team.token, ids: ["game", team.id], spread: PHONE_SPREAD_MS, onSignal });
      }),
    )),
  );
}
for (const path of ["/admin/rally/nusantara-war/monitor", "/admin/rally/nusantara-war/regions"]) {
  closers.push(await openScreen({ kind: "big screen", path, cookie: admin.cookie, token: admin.token, ids: ["game", "monitor"], spread: SCREEN_SPREAD_MS }));
}

out(`Playing for ${seconds} s: ${stationCount} booths, one action every ${everySeconds} s each`);
const endAt = performance.now() + seconds * 1000;
// Every booth and post of the game, weighted roughly like a real round. Refusals by the rules ("nw:..." such as no
// money or region taken) are served requests, not errors.
// The rules saying no (a team already scored at a post, a cancelled result) are answers, not failures.
const RULE_REFUSALS = ["This team already has a result at this post", "This result was already cancelled"];
const isRuleRefusal = (message) => message.startsWith("nw:") || RULE_REFUSALS.includes(message);
async function timed(kind, promise) {
  const started = performance.now();
  const { data, error } = await promise;
  note(kind, performance.now() - started);
  if (error && !isRuleRefusal(error.message)) noteError(kind, error.message);
  return { data, error };
}
const ACTIONS = [
  [20, "item buy/sell", (team) => lo.db.rpc("nw_item_trade", { p_key: key(), p_registration_id: team.id, p_item_id: pick([weapon, shieldItem, healItem].filter(Boolean)).id, p_qty: Math.random() < 0.7 ? 1 : -1 })],
  [12, "attack team", (team, target) => lo.db.rpc("nw_attack_team", { p_key: key(), p_registration_id: team.id, p_target_id: target.id, p_items: { [weapon.id]: 1 } })],
  [12, "region buy/sell", async (team) => {
    const { data } = await lo.db.rpc("nw_booth_catalog", { p_booth: "region" });
    const owned = (data?.regions ?? []).filter((r) => r.owner_id === team.id);
    if (owned.length && Math.random() < 0.3) return lo.db.rpc("nw_region_sell", { p_key: key(), p_registration_id: team.id, p_region_id: pick(owned).id });
    const free = (data?.regions ?? []).filter((r) => !r.owner_id);
    return free.length ? lo.db.rpc("nw_region_buy", { p_key: key(), p_registration_id: team.id, p_region_id: pick(free).id }) : { data: null, error: null };
  }],
  [8, "attack region", async (team) => {
    const { data } = await lo.db.rpc("nw_booth_catalog", { p_booth: "attack" });
    const theirs = (data?.regions ?? []).filter((r) => r.owner_id && r.owner_id !== team.id);
    if (!theirs.length) return { data: null, error: null };
    const region = pick(theirs);
    return lo.db.rpc("nw_attack_region", { p_key: key(), p_registration_id: team.id, p_region_id: region.id, p_expected_owner_id: region.owner_id, p_items: { [weapon.id]: 1 } });
  }],
  [8, "shield", (team) => (shieldItem ? lo.db.rpc("nw_shield", { p_key: key(), p_registration_id: team.id, p_items: { [shieldItem.id]: 1 } }) : { data: null, error: null })],
  [8, "heal", (team) => (healItem ? lo.db.rpc("nw_heal", { p_key: key(), p_registration_id: team.id, p_item_id: healItem.id }) : { data: null, error: null })],
  [8, "investment", async (team) => {
    if (!assets.length) return { data: null, error: null };
    const { data } = await lo.db.rpc("nw_booth_catalog", { p_booth: "investment" });
    const asset = pick(data?.assets ?? assets);
    return lo.db.rpc("nw_asset_trade", { p_key: key(), p_registration_id: team.id, p_asset_id: asset.id, p_units: Math.random() < 0.6 ? 1 : -1, p_expected_price: asset.trade_price });
  }],
  [4, "news", (team) => lo.db.rpc("nw_news_buy", { p_key: key(), p_registration_id: team.id })],
  [12, "post claim+save", async (team, target) => {
    if (!posts?.length || team === target) return { data: null, error: null };
    const post = pick(posts);
    const a = await lo.db.rpc("nw_pos_claim", { p_post_id: post.id, p_code: codeOf.get(team.id) });
    if (a.error) return a;
    const b = await lo.db.rpc("nw_pos_claim", { p_post_id: post.id, p_code: codeOf.get(target.id) });
    if (b.error) {
      await lo.db.rpc("nw_pos_release", { p_post_id: post.id, p_registration_id: team.id });
      return b;
    }
    return lo.db.rpc("nw_pos_save", { p_key: key(), p_post_id: post.id, p_outcomes: { [team.id]: "win", [target.id]: "lose" } });
  }],
  [8, "classic rally record", (team) => (posts?.length
    ? lo.db.rpc("rally_record_result", { p_post_id: pick(posts).id, p_registration_id: team.id, p_outcome: "win", p_client_request_id: key() })
    : { data: null, error: null })],
];
const totalWeight = ACTIONS.reduce((sum, [w]) => sum + w, 0);
function chooseAction() {
  let r = Math.random() * totalWeight;
  for (const action of ACTIONS) if ((r -= action[0]) < 0) return action;
  return ACTIONS[0];
}
async function station() {
  await sleep(Math.random() * everySeconds * 1000);
  while (performance.now() < endAt) {
    const team = pick(teams);
    let target = pick(teams);
    if (target === team) target = teams[(teams.indexOf(team) + 1) % teams.length];
    const [, name, run] = chooseAction();
    await timed(`booth: ${name}`, Promise.resolve().then(() => run(team, target)));
    await sleep(everySeconds * 1000 * (0.5 + Math.random()));
  }
}
// Participants watching the Rally leaderboard page, like phones left open on it.
async function leaderboardViewer(team) {
  while (performance.now() < endAt) {
    await load("rally leaderboard", "/rally/leaderboard", team.cookie, true);
    await sleep(15_000 * (0.5 + Math.random()));
  }
}
const stations = [...Array.from({ length: stationCount }, station), ...teams.map(leaderboardViewer)];
// The worst moment: one event that touches every team, so every phone loads again.
await sleep(seconds * 500);
eventAt = performance.now();
const { error: eventError } = await admin.db.rpc("nw_run_event", {
  p_key: crypto.randomUUID(),
  p_type: "cash_adjust",
  p_payload: { target: "all", amount: 1000, reason: "Load test" },
  p_announce: true,
  p_announcement: "Load test",
});
if (eventError) noteError("event", eventError.message);
note("event for all teams", performance.now() - eventAt);
await Promise.all(stations);
// Refreshes that are still waiting.
await sleep(PHONE_SPREAD_MS + 2000);
stopping = true;
closers.forEach((close) => close());

const percentile = (sorted, p) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]);
const result = Object.fromEntries(
  Object.entries(samples).map(([kind, values]) => {
    const sorted = values.sort((a, b) => a - b);
    return [kind, { count: sorted.length, p50: percentile(sorted, 50), p95: percentile(sorted, 95), max: Math.round(sorted.at(-1)) }];
  }),
);
out("");
for (const [kind, r] of Object.entries(result)) out(`${kind.padEnd(24)} ${String(r.count).padStart(5)}×  p50 ${r.p50} ms  p95 ${r.p95} ms  max ${r.max} ms`);
const heard = result["event reaches a phone"]?.count ?? 0;
out(`The event reached ${heard} of ${phones.length} phones.`);
out(Object.keys(errors).length ? `Errors:\n${Object.entries(errors).map(([text, n]) => `  ${n}× ${text}`).join("\n")}` : "No errors.");
if (arg("--out")) await writeFile(arg("--out"), `${JSON.stringify({ base, startedAt, finishedAt: new Date().toISOString(), teamCount, phonesPerTeam, stationCount, everySeconds, seconds, result, heard, errors }, null, 2)}\n`);
process.exit(Object.keys(errors).length || heard < phones.length ? 1 : 0);
