import "server-only";
import { nwLeaderboardModeSchema, nwSettingsSchema } from "@/lib/validations/nusantara-war";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  NwAdminContent,
  NwAdminCorrections,
  NwAdminEvents,
  NwAdminState,
  NwBooth,
  NwCatalog,
  NwMonitorState,
  NwMyTeam,
  NwPosState,
  NwStatus,
  NwWorld,
} from "@/types/nusantara-war";

const ROUND_SELECT = "number, duration_sec, value_multiplier, status, clock_offset_sec, clock_anchor, started_at";

// Everything the admin control page shows. Admin only (RLS): returns null for anyone else or before the migration.
export async function getNwAdminState(): Promise<NwAdminState | null> {
  const supabase = await createSupabaseServerClient();
  const game = await supabase.from("nw_game").select("settings, current_round, leaderboard_mode").eq("id", 1).maybeSingle();
  // PGRST205: the table is not there yet. Any other error must not look like an empty or finished game.
  if (game.error?.code === "PGRST205") return null;
  if (game.error) throw new Error(`Could not load the game: ${game.error.message}`);
  if (!game.data) return null;

  const [rounds, teams, booths, corrections, failed] = await Promise.all([
    supabase
      .from("nw_rounds")
      .select(ROUND_SELECT)
      .order("number")
      .throwOnError(),
    supabase
      .from("nw_teams")
      .select("registration_id, code, cash, hp, shield, registration:registrations ( team_name, school, rally_qr_token )")
      .order("code")
      .throwOnError(),
    supabase.from("nw_booth_rounds").select("booth, round").eq("is_open", false).throwOnError(),
    supabase.from("nw_corrections").select("id", { count: "exact", head: true }).eq("status", "pending").throwOnError(),
    // Only this round's: an older one no longer needs anything.
    supabase
      .from("nw_events")
      .select("id", { count: "exact", head: true })
      .eq("round", game.data.current_round ?? 0)
      .not("result->error", "is", null)
      .throwOnError(),
  ]);

  return {
    serverNow: new Date().toISOString(),
    settings: nwSettingsSchema.parse(game.data.settings),
    leaderboardMode: nwLeaderboardModeSchema.parse(game.data.leaderboard_mode),
    currentRound: game.data.current_round,
    rounds: rounds.data,
    teams: teams.data.map(({ registration, ...team }) => ({
      ...team,
      team_name: registration?.team_name ?? "",
      school: registration?.school ?? null,
      qr_token: registration?.rally_qr_token ?? "",
    })),
    closedBooths: booths.data,
    pendingCorrections: corrections.count ?? 0,
    failedEvents: failed.count ?? 0,
  };
}

// Before the migration (PGRST202: no such function) the game's links do not show. Any other error is thrown: taken for
// "no game", it would send LOs to the points screens in the middle of Nusantara War.
export async function getNwStatus(): Promise<NwStatus> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_status");
  if (error && error.code !== "PGRST202") throw new Error(`Could not load the game status: ${error.message}`);
  return (data as NwStatus | null) ?? { ready: false, playing: false };
}

// The sum of these signals' versions. Read before the data: useNwLive loads again when it has grown since. Without ids:
// the round and the signed-in participant's own team (RLS shows no other).
export async function getNwSeen(ids?: string[]): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const signals = supabase.from("nw_live").select("version");
  const { data } = await (ids ? signals.in("id", ids) : signals.neq("id", "monitor"));
  return (data ?? []).reduce((sum, row) => sum + row.version, 0);
}

export async function getNwPosState(postId: string): Promise<NwPosState | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_pos_state", { p_post_id: postId });
  // Not this LO's post, inactive, or not a post of this game.
  if (error?.code === "42501" || error?.message.startsWith("nw:")) return null;
  if (error) throw new Error(`Could not load the post: ${error.message}`);
  return data as unknown as NwPosState;
}

export async function getNwCatalog(booth: NwBooth): Promise<NwCatalog> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_booth_catalog", { p_booth: booth });
  if (error) throw new Error(`Could not load the booth: ${error.message}`);
  return data as unknown as NwCatalog;
}

// The signed-in participant's team, or null when they are not in the game.
export async function getNwMyTeam(): Promise<NwMyTeam | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_my_team");
  if (error) throw new Error(`Could not load your team: ${error.message}`);
  return data as unknown as NwMyTeam | null;
}

export async function getNwWorld(): Promise<NwWorld> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_world");
  if (error) throw new Error(`Could not load the regions: ${error.message}`);
  return data as unknown as NwWorld;
}

export async function getNwMonitor(): Promise<NwMonitorState> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_monitor");
  if (error) throw new Error(`Could not load the monitor: ${error.message}`);
  return data as unknown as NwMonitorState;
}

// ----- Admin pages. RLS: admins only. -----

export async function getNwAdminContent(): Promise<NwAdminContent> {
  const supabase = await createSupabaseServerClient();
  const [items, assets, news, rounds] = await Promise.all([
    supabase.from("nw_items").select("id, name, kind, amount, is_percent, price, drop_weight, is_active").order("sort").order("id").throwOnError(),
    supabase.from("nw_assets").select("id, name, base_price, sigma, current_price").order("sort").order("id").throwOnError(),
    supabase.from("nw_news").select("round, title, body, updated_at").order("round").throwOnError(),
    supabase.from("nw_rounds").select(ROUND_SELECT).order("number").throwOnError(),
  ]);
  return { items: items.data, assets: assets.data, news: news.data, rounds: rounds.data };
}

const teamOption = (team: { registration_id: string; code: string; registration: { team_name: string } | null }) => ({
  value: team.registration_id,
  label: `${team.code} · ${team.registration?.team_name ?? ""}`,
});

export async function getNwAdminEvents(): Promise<NwAdminEvents> {
  const supabase = await createSupabaseServerClient();
  const [events, rounds, assets, regions, teams, game] = await Promise.all([
    supabase
      .from("nw_events")
      .select("id, round, type, source, start_sec, duration_sec, payload, status, announce, announcement, result")
      .order("id", { ascending: false })
      .limit(100)
      .throwOnError(),
    supabase.from("nw_rounds").select("number, status").order("number").throwOnError(),
    supabase.from("nw_assets").select("id, name").order("sort").order("id").throwOnError(),
    supabase.from("nw_regions").select("island, province").order("id").throwOnError(),
    supabase.from("nw_teams").select("registration_id, code, registration:registrations ( team_name )").order("code").throwOnError(),
    supabase.from("nw_game").select("current_round").eq("id", 1).single().throwOnError(),
  ]);
  const names = (key: "island" | "province") => [...new Set(regions.data.map((r) => r[key]))].map((name) => ({ value: `${key}:${name}`, label: name }));
  return {
    events: events.data,
    currentRound: game.data.current_round,
    options: {
      rounds: rounds.data.filter((r) => r.status !== "converted" && r.status !== "time_up").map((r) => ({ value: String(r.number), label: String(r.number) })),
      assets: assets.data.map((a) => ({ value: String(a.id), label: a.name })),
      islands: names("island"),
      provinces: names("province"),
      teams: teams.data.map(teamOption),
    },
  };
}

export async function getNwAdminCorrections(): Promise<NwAdminCorrections> {
  const supabase = await createSupabaseServerClient();
  const [corrections, teams, items] = await Promise.all([
    supabase
      .from("nw_corrections")
      .select("id, outcome, reason, status, created_at, result:nw_pos_results ( outcome, team:nw_teams ( code ), post:rally_posts ( name ) )")
      .order("id", { ascending: false })
      .limit(100)
      .throwOnError(),
    supabase.from("nw_teams").select("registration_id, code, registration:registrations ( team_name )").order("code").throwOnError(),
    supabase.from("nw_items").select("id, name").order("sort").order("id").throwOnError(),
  ]);
  return {
    corrections: corrections.data
      .map(({ result, ...row }) => ({
        ...row,
        from: result.outcome,
        code: result.team.code,
        post: result.post.name,
      }))
      // Waiting ones first; both groups stay newest first.
      .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending")),
    teams: teams.data.map(teamOption),
    items: items.data.map((i) => ({ value: String(i.id), label: i.name })),
  };
}
