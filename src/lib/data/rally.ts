import "server-only";
import { rankRallyScores } from "@/lib/rally/ranking";
import { searchPattern } from "@/lib/search-pattern";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  LoAccount,
  LoPost,
  RallyCompetition,
  RallyFilters,
  RallyLogEntry,
  RallyLogList,
  RallyPostOption,
  RallyPostWithLos,
  RallyRecentResult,
  RallyResultList,
  RallyResultRow,
  RallyScore,
  RallySession,
} from "@/types/rally";

const POST_SELECT = `
  id, name, kind, location, points_win, points_lose, points_draw, allow_draw, is_active, updated_at,
  nw_win_reward, nw_lose_reward, nw_drop_chance, nw_explanation,
  assignments:rally_post_assignments ( lo:profiles ( id, full_name ) )
`;

// Rally Games runs on the competition of type "logic" (Category 2).
export async function getRallyCompetition(): Promise<RallyCompetition | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("competitions")
    .select("id, name")
    .eq("type", "logic")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not load the rally competition: ${error.message}`);
  return data;
}

export async function listRallyPosts(competitionId: string): Promise<RallyPostWithLos[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("rally_posts").select(POST_SELECT).eq("competition_id", competitionId).order("name");
  if (error) throw new Error(`Could not load the posts: ${error.message}`);
  return data as unknown as RallyPostWithLos[];
}

export async function getRallyPost(id: string): Promise<RallyPostWithLos | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("rally_posts").select(POST_SELECT).eq("id", id).maybeSingle().throwOnError();
  return data as unknown as RallyPostWithLos | null;
}

export async function listLoAccounts(): Promise<LoAccount[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name, email").eq("role", "lo").order("full_name");
  if (error) throw new Error(`Could not load the LO accounts: ${error.message}`);
  return data;
}

// RLS limits assignments to the signed-in LO's own.
export async function listMyLoPosts(userId: string): Promise<LoPost[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rally_post_assignments")
    .select("post:rally_posts ( id, competition_id, name, kind, location, allow_draw, is_active, points_win, points_lose, points_draw )")
    .eq("lo_id", userId);
  if (error) throw new Error(`Could not load your posts: ${error.message}`);
  return (data as unknown as { post: LoPost | null }[]).flatMap((row) => (row.post ? [row.post] : []));
}

export async function listRecentRallyResults(postId: string): Promise<RallyRecentResult[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("rally_recent_results", { p_post_id: postId });
  if (error) throw new Error(`Could not load the latest results: ${error.message}`);
  return data;
}

export const RALLY_PAGE_SIZE = 25;

export async function listRallyPostOptions(competitionId: string): Promise<RallyPostOption[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("rally_posts").select("id, name, allow_draw").eq("competition_id", competitionId).order("name");
  if (error) throw new Error(`Could not load the posts: ${error.message}`);
  return data;
}

// Active results only. Undone and corrected ones remain in the log.
export async function listRallyResults(filters: RallyFilters): Promise<RallyResultList> {
  const supabase = await createSupabaseServerClient();
  const from = (filters.page - 1) * RALLY_PAGE_SIZE;
  let query = supabase
    .from("rally_results")
    .select(
      `id, outcome, points, recorded_at,
       post:rally_posts ( id, name, allow_draw ),
       registration:registrations!inner ( id, team_name, school ),
       recorder:profiles!rally_results_recorded_by_fkey ( full_name ),
       corrector:profiles!rally_results_corrected_by_fkey ( full_name )`,
      { count: "exact" },
    )
    .is("voided_at", null)
    .order("recorded_at", { ascending: false })
    .range(from, from + RALLY_PAGE_SIZE - 1);
  if (filters.post) query = query.eq("post_id", filters.post);
  if (filters.team) query = query.eq("registration_id", filters.team);
  if (filters.q) query = query.ilike("registration.team_name", searchPattern(filters.q));

  const { data, count, error } = await query;
  // A page past the last one (an old link, or fewer rows since) is empty or "range not satisfiable".
  if (filters.page > 1 && (error?.code === "PGRST103" || data?.length === 0)) return listRallyResults({ ...filters, page: 1 });
  if (error) throw new Error(`Could not load the results: ${error.message}`);
  return { rows: data as unknown as RallyResultRow[], total: count ?? 0, page: filters.page, pageSize: RALLY_PAGE_SIZE };
}

export async function listRallyLog(filters: RallyFilters): Promise<RallyLogList> {
  const supabase = await createSupabaseServerClient();
  const from = (filters.page - 1) * RALLY_PAGE_SIZE;
  let query = supabase
    .from("rally_result_log")
    .select(
      `id, action, old_outcome, new_outcome, old_points, new_points, reason, created_at,
       post:rally_posts ( name ),
       registration:registrations!inner ( id, team_name ),
       actor:profiles!rally_result_log_actor_id_fkey ( full_name )`,
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + RALLY_PAGE_SIZE - 1);
  if (filters.post) query = query.eq("post_id", filters.post);
  if (filters.team) query = query.eq("registration_id", filters.team);
  if (filters.q) query = query.ilike("registration.team_name", searchPattern(filters.q));

  const { data, count, error } = await query;
  // A page past the last one (an old link, or fewer rows since) is empty or "range not satisfiable".
  if (filters.page > 1 && (error?.code === "PGRST103" || data?.length === 0)) return listRallyLog({ ...filters, page: 1 });
  if (error) throw new Error(`Could not load the log: ${error.message}`);
  return { rows: data as unknown as RallyLogEntry[], total: count ?? 0, page: filters.page, pageSize: RALLY_PAGE_SIZE };
}

const SCORE_COLUMNS = "registration_id, team_name, school, total_points, posts_finished, last_result_at, updated_at";

// A trigger creates the session with every Rally competition.
// Before reading it, closes the participants' leaderboard for the last 15 minutes if that time has come.
export async function getRallySession(competitionId: string): Promise<RallySession> {
  const supabase = await createSupabaseServerClient();
  const { data: autoFreezeAt } = await supabase.rpc("rally_leaderboard_freeze_check", { p_competition_id: competitionId });
  const { data, error } = await supabase
    .from("rally_sessions")
    .select("competition_id, status, leaderboard_frozen_at, leaderboard_frozen_auto, scheduled_end_at")
    .eq("competition_id", competitionId)
    .single();
  if (error) throw new Error(`Could not load the Rally session: ${error.message}`);
  return { ...data, autoFreezeAt: autoFreezeAt ?? null };
}

// RLS: admins always, participants only while not frozen.
// The admin's board hides these teams, as the participants' board does (RLS).
export async function getRallyDisqualifiedIds(competitionId: string): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("registrations").select("id").eq("competition_id", competitionId).not("disqualified_at", "is", null).throwOnError();
  return data.map((r) => r.id);
}

export async function getRallyLeaderboard(competitionId: string): Promise<RallyScore[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rally_scores")
    .select(SCORE_COLUMNS)
    .eq("competition_id", competitionId);
  if (error) throw new Error(`Could not load the leaderboard: ${error.message}`);
  return rankRallyScores(data);
}
