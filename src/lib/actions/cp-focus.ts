"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/data/auth";
import { focusLeaveSchema, focusReturnSchema } from "@/lib/validations/cp";
import type { ActionResult } from "@/types";
import type { FocusLeaveInput, FocusReturnInput, FocusReturnResult } from "@/types/cp";

// A browser that flips focus in a loop should not flood the table.
const MAX_EVENTS_PER_MINUTE = 30;

// The participant's own accepted CP team, read through their session so RLS decides; only while the contest is live.
async function liveTeam() {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("cp_access");
  const row = data?.find((r) => r.session_status === "live");
  return row ? { user, competitionId: row.competition_id, registrationId: row.registration_id } : null;
}

// The participant left the contest page. Returns the row id so the return can close it.
export async function recordFocusLeave(input: FocusLeaveInput): Promise<ActionResult<{ id: string } | null>> {
  const parsed = focusLeaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };

  const team = await liveTeam();
  if (!team) return { ok: true, data: null };

  const admin = createSupabaseAdminClient();
  const { count } = await admin
    .from("cp_focus_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", team.user.id)
    .gte("left_at", new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) >= MAX_EVENTS_PER_MINUTE) return { ok: true, data: null };

  const { data, error } = await admin
    .from("cp_focus_events")
    .insert({
      competition_id: team.competitionId,
      registration_id: team.registrationId,
      user_id: team.user.id,
      problem_id: parsed.data.problemId,
      kind: parsed.data.kind,
    })
    .select("id")
    .single();
  if (error) return { ok: false, message: "errors.generic" };
  return { ok: true, data: { id: data.id } };
}

// The team's warnings so far, and whether any of the rows just closed became one (the database decides).
async function warningResult(closed: { registration_id: string; is_warning: boolean }[]): Promise<FocusReturnResult | null> {
  const team = closed[0]?.registration_id;
  if (!team) return null;
  const admin = createSupabaseAdminClient();
  const { count } = await admin
    .from("cp_focus_events")
    .select("id", { count: "exact", head: true })
    .eq("registration_id", team)
    .eq("is_warning", true);
  return { warned: closed.some((row) => row.is_warning), warnings: count ?? 0 };
}

// The participant is back on the contest page. The browser measures the stretch, because this call and the one that
// opened the row both wait behind a Run or Submit. That trusts it no more than before: it already decides whether to
// report anything at all.
export async function recordFocusReturn(input: FocusReturnInput): Promise<ActionResult<FocusReturnResult | null>> {
  const parsed = focusReturnSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "errors.signInAgain" };

  const returnedAt = Date.now() - parsed.data.sinceReturnMs;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("cp_focus_events")
    .update({ left_at: new Date(returnedAt - parsed.data.awayMs).toISOString(), returned_at: new Date(returnedAt).toISOString() })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .is("returned_at", null)
    .select("registration_id, is_warning");
  return { ok: true, data: await warningResult(data ?? []) };
}

// A fresh load of a contest page: anything this participant left open (the page closed or crashed while away)
// ended now, when they came back.
export async function closeOpenFocusEvents(): Promise<ActionResult<FocusReturnResult | null>> {
  const user = await getCurrentUser();
  if (!user || user.role === "admin") return { ok: true, data: null };

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("cp_focus_events")
    .update({ returned_at: new Date().toISOString(), returned_by_reload: true })
    .eq("user_id", user.id)
    .is("returned_at", null)
    .select("registration_id, is_warning");
  return { ok: true, data: await warningResult(data ?? []) };
}
