// Seeds the TEST database for the full load test (scripts/load-test-all.sh): a Rally competition with 50 teams that
// play Nusantara War and classic Rally posts, and 10 extra CP teams (e2e-cp-21 ... 30) on top of `pnpm seed:cp`, so
// the CP stage can use 30 teams. Everything it creates is separate from real data and --reset removes exactly that.
//
//   node --env-file=<test env> scripts/seed-load-test.mjs --confirm <NEXT_PUBLIC_SUPABASE_URL> [--teams 50] [--posts 20]
//   node --env-file=<test env> scripts/seed-load-test.mjs --confirm <NEXT_PUBLIC_SUPABASE_URL> --reset
//
// Accounts: nw-admin, nw-lo, nw-p1 ... nw-pN @nplc.test (LOAD_TEST_PASSWORD) and e2e-cp-21 ... 30 @nplc.test
// (E2E_CP_PASSWORD). It takes over the Nusantara War game (there is only one per database) and resets it, so it
// refuses production and needs the database URL typed on the command line.
//
// Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, LOAD_TEST_PASSWORD and
// E2E_CP_PASSWORD. Run `pnpm seed:cp` first: the extra CP teams join its "e2e-cp" competition.

import { createClient } from "@supabase/supabase-js";

const PROD_HOSTS = new Set(["nplc.ciputra.ac.id", "nplc.simawa-imtuc.com", "supabase.simawa-imtuc.com"]);
const SLUG = "load-rally";
const DOMAIN = "nplc.test";
const CP_SLUG = "e2e-cp";
const CP_EXTRA = [21, 30];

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

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.LOAD_TEST_PASSWORD;
const cpPassword = process.env.E2E_CP_PASSWORD;
if (!url || !anonKey || !serviceKey) fail("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be set.");
if (PROD_HOSTS.has(new URL(url).hostname)) fail("Refusing to seed production.");
if (arg("--confirm") !== url) fail(`Refusing to run. Pass --confirm ${url} if this is the TEST database.`);
const reset = args.includes("--reset");
const teamCount = Number(arg("--teams") ?? 50);
const postCount = Number(arg("--posts") ?? 20);
if (!Number.isInteger(teamCount) || teamCount < 3 || teamCount > 99) fail("--teams must be 3–99.");
if (!Number.isInteger(postCount) || postCount < 1 || postCount > 40) fail("--posts must be 1–40.");
if (!reset && (!password || password.length < 8)) fail("Set LOAD_TEST_PASSWORD (at least 8 characters).");
if (!reset && (!cpPassword || cpPassword.length < 8)) fail("Set E2E_CP_PASSWORD (at least 8 characters).");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(url, serviceKey, options);
const pad = (n) => String(n).padStart(2, "0");
const must = async (label, promise) => {
  const { data, error } = await promise;
  if (error) fail(`${label}: ${error.message}`);
  return data;
};
const isRallySeed = (email) => /^nw-(admin|lo|p\d+)@/.test(email ?? "") && email.endsWith(`@${DOMAIN}`);
const isCpExtra = (email) => {
  const match = /^e2e-cp-(\d+)@/.exec(email ?? "");
  return !!match && email.endsWith(`@${DOMAIN}`) && Number(match[1]) >= CP_EXTRA[0] && Number(match[1]) <= CP_EXTRA[1];
};

async function allUsers() {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`list accounts: ${error.message}`);
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return users;
}

async function adminClient() {
  const client = createClient(url, anonKey, options);
  const { error } = await client.auth.signInWithPassword({ email: `nw-admin@${DOMAIN}`, password });
  if (error) fail(`nw-admin@${DOMAIN}: ${error.message}`);
  return client;
}

// ----- Reset -----

async function removeSeed() {
  const competition = await must("find competition", db.from("competitions").select("id").eq("slug", SLUG).maybeSingle());
  if (competition) {
    const teams = await must(
      "list teams",
      db.from("registrations").select("team_name, leader:profiles!registrations_leader_id_fkey ( email )").eq("competition_id", competition.id),
    );
    const real = teams.filter((team) => !isRallySeed(team.leader?.email));
    if (real.length > 0) fail(`Nothing deleted: ${real.length} teams in "${SLUG}" were not made by this seed.`);
    const ids = (await must("list team ids", db.from("registrations").select("id").eq("competition_id", competition.id))).map((r) => r.id);
    const game = await must("read game", db.from("nw_game").select("competition_id").eq("id", 1).maybeSingle());
    if (game?.competition_id === competition.id) {
      // Stop the round first, or the pg_cron ticker keeps running every 5 seconds: nw_reset_game stops it, and it needs
      // the admin's login. The service role gives nw-admin a fresh random password first, so this also works for a reset
      // run later without the original run's password.
      const adminUser = (await allUsers()).find((u) => u.email === `nw-admin@${DOMAIN}`);
      if (!adminUser) fail("nw-admin is gone, so nw_reset_game cannot run: reset the game from Admin → Nusantara War, then rerun --reset.");
      const resetPassword = `Rs-${crypto.randomUUID()}`;
      await must("set admin password", db.auth.admin.updateUserById(adminUser.id, { password: resetPassword }));
      const client = createClient(url, anonKey, options);
      const { error: signInError } = await client.auth.signInWithPassword({ email: `nw-admin@${DOMAIN}`, password: resetPassword });
      if (signInError) fail(`nw-admin sign-in for the reset: ${signInError.message}`);
      const { error: resetError } = await client.rpc("nw_reset_game", { p_confirm: "RESET" });
      if (resetError) fail(`reset game: ${resetError.message}`);
      if (ids.length) await must("delete game teams", db.from("nw_teams").delete().in("registration_id", ids));
      await must("release game", db.from("nw_game").update({ competition_id: null }).eq("id", 1));
    }
    // Classic Rally results keep the team (foreign key without cascade): remove the log and the results first.
    if (ids.length) {
      await must("delete Rally result log", db.from("rally_result_log").delete().in("registration_id", ids));
      await must("delete Rally results", db.from("rally_results").delete().in("registration_id", ids));
    }
    await must("delete teams", db.from("registrations").delete().eq("competition_id", competition.id));
    // Order verified by Grevi on a local database: posts (their LO assignments go with them) before the competition.
    await must("delete posts", db.from("rally_posts").delete().eq("competition_id", competition.id));
    await must("delete competition", db.from("competitions").delete().eq("id", competition.id));
  }
  let removed = 0;
  for (const user of (await allUsers()).filter((u) => isRallySeed(u.email) || isCpExtra(u.email))) {
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) fail(`delete ${user.email}: ${error.message}`);
    removed++;
  }
  out(`Removed "${SLUG}" and ${removed} load-test accounts.`);
}

// ----- Seed -----

async function createAccount(email, pw, fullName) {
  const { data, error } = await db.auth.admin.createUser({ email, password: pw, email_confirm: true, user_metadata: { full_name: fullName } });
  if (error) fail(`create ${email}: ${error.message}`);
  return data.user.id;
}

async function addTeam(competitionId, userId, n, teamName, email, nisnPrefix) {
  const registration = await must(
    `create team ${teamName}`,
    db
      .from("registrations")
      .insert({ competition_id: competitionId, leader_id: userId, team_name: teamName, school: `SMA Uji ${pad(n % 25)}`, status: "accepted" })
      .select("id")
      .single(),
  );
  await must(
    `add leader ${teamName}`,
    db.from("registration_members").insert({
      registration_id: registration.id,
      user_id: userId,
      is_leader: true,
      full_name: `Bot ${teamName}`,
      email,
      phone: `0811000000${pad(n)}`,
      // NISN is unique across the whole database, so Rally and CP bots use different prefixes.
      nisn: `${nisnPrefix}${String(n).padStart(8, "0")}`,
    }),
  );
  return registration.id;
}

async function seedRally() {
  const game = await db.from("nw_game").select("id").eq("id", 1).maybeSingle();
  if (game.error || !game.data) fail("This database has no Nusantara War game: apply migration 20261226100000 first.");

  const competition = await must(
    "create competition",
    db
      .from("competitions")
      .insert({
        slug: SLUG,
        name: "Load Test Rally",
        type: "logic",
        description: "Lomba contoh untuk load test. Tidak tampil di situs.",
        is_active: false,
        fee: 0,
        min_members: 1,
        max_members: 3,
        payment_method: "qris",
        sort_order: 98,
      })
      .select("id")
      .single(),
  );

  const adminId = await createAccount(`nw-admin@${DOMAIN}`, password, "Admin Load Test");
  const loId = await createAccount(`nw-lo@${DOMAIN}`, password, "LO Load Test");
  await must("make admin", db.from("profiles").update({ role: "admin" }).eq("id", adminId));
  await must("make LO", db.from("profiles").update({ role: "lo" }).eq("id", loId));

  for (let n = 1; n <= teamCount; n++) {
    const email = `nw-p${n}@${DOMAIN}`;
    const userId = await createAccount(email, password, `Bot Rally ${pad(n)}`);
    await addTeam(competition.id, userId, n, `Rally Bot ${pad(n)}`, email, "98");
  }

  const posts = await must(
    "create posts",
    db
      .from("rally_posts")
      .insert(Array.from({ length: postCount }, (_, i) => ({ competition_id: competition.id, name: `Pos Uji ${pad(i + 1)}`, nw_explanation: "Pos untuk load test." })))
      .select("id"),
  );
  await must("assign LO", db.from("rally_post_assignments").insert(posts.map((p) => ({ post_id: p.id, lo_id: loId }))));
  await must("open Rally session", db.from("rally_sessions").update({ status: "open" }).eq("competition_id", competition.id));

  // The game is one per database: reset it, give it to this competition, add the teams and start round 1.
  const admin = await adminClient();
  const { error: resetError } = await admin.rpc("nw_reset_game", { p_confirm: "RESET" });
  if (resetError) fail(`reset game: ${resetError.message}`);
  await must("clear old game teams", db.from("nw_teams").delete().neq("code", ""));
  await must("give game to the load test", db.from("nw_game").update({ competition_id: competition.id }).eq("id", 1));
  const { error: setupError } = await admin.rpc("nw_setup_teams");
  if (setupError) fail(`set up teams: ${setupError.message}`);
  const { error: startError } = await admin.rpc("nw_start_round", { p_number: 1 });
  if (startError) fail(`start round 1: ${startError.message}`);

  out(`Seeded "${SLUG}": ${teamCount} teams (nw-p1 … nw-p${teamCount}), ${postCount} posts, Rally session open, Nusantara War round 1 running.`);
}

async function seedCpExtra() {
  const competition = await must("find CP competition", db.from("competitions").select("id").eq("slug", CP_SLUG).maybeSingle());
  if (!competition) fail(`No "${CP_SLUG}" competition: run \`pnpm seed:cp\` first.`);
  for (let n = CP_EXTRA[0]; n <= CP_EXTRA[1]; n++) {
    const email = `e2e-cp-${pad(n)}@${DOMAIN}`;
    const userId = await createAccount(email, cpPassword, `Peserta E2E ${pad(n)}`);
    await addTeam(competition.id, userId, n, `CP Bot ${pad(n)}`, email, "97");
  }
  out(`Added CP teams e2e-cp-${CP_EXTRA[0]} … ${CP_EXTRA[1]} to "${CP_SLUG}".`);
}

await removeSeed();
if (!reset) {
  await seedRally();
  await seedCpExtra();
}
