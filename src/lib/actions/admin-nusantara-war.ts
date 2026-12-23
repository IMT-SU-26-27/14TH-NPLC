"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/data/auth";
import { errorState, fieldErrorState, successState } from "@/lib/form";
import { nwFailure, nwFailureState } from "@/lib/nusantara-war/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NW_FLAG_SETTINGS, NW_NUMBER_SETTINGS, nwBoothSchema, nwRoundNumberSchema, nwRoundSchema, nwSettingsSchema } from "@/lib/validations/nusantara-war";
import type { ActionResult, FormState } from "@/types";
import type { NwSettings } from "@/types/nusantara-war";

// The database checks the admin role again in every nw_* function; this only gives a clearer message first.
async function isAdmin() {
  return (await getCurrentUser())?.role === "admin";
}

const NOT_ADMIN = { ok: false, message: "errors.adminOnly" } as const;

// loaded: the settings the page showed. Only what the admin changed is sent, so an older page never puts back a value
// another admin has changed since.
export async function saveNwSettings(loaded: NwSettings, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const raw: Record<string, unknown> = { leaderboard_metric: formData.get("leaderboard_metric") };
  for (const f of Object.values(NW_NUMBER_SETTINGS).flat()) raw[f.key] = formData.get(f.key);
  for (const key of NW_FLAG_SETTINGS) raw[key] = formData.get(key) === "on";
  const parsed = nwSettingsSchema.safeParse(raw);
  if (!parsed.success) return fieldErrorState(parsed.error);

  const changed = Object.fromEntries(Object.entries(parsed.data).filter(([key, value]) => value !== loaded[key as keyof NwSettings]));
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_save_settings", { p_settings: changed });
  if (error) return nwFailureState(error);

  refresh();
  return successState("nw.admin.settings.saved");
}

export async function updateNwRound(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwRoundSchema.safeParse({
    number: formData.get("number"),
    durationMin: formData.get("durationMin"),
    multiplier: formData.get("multiplier"),
  });
  if (!parsed.success) return fieldErrorState(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_update_round", {
    p_number: parsed.data.number,
    p_duration_min: parsed.data.durationMin,
    p_multiplier: parsed.data.multiplier,
  });
  if (error) return nwFailureState(error);

  refresh();
  return successState("nw.admin.rounds.saved");
}

export async function setupNwTeams(): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_setup_teams");
  if (error) return nwFailure(error);

  refresh();
  const added = (data as { added?: number } | null)?.added ?? 0;
  return { ok: true, data: undefined, message: "nw.admin.teams.added", params: { count: added } };
}

// The round buttons. Each one is a single call; the database refuses a step that does not fit the round's state.
export async function changeNwRound(step: "start" | "pause" | "resume" | "convert", round?: number): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createSupabaseServerClient();
  let result;
  if (step === "start") {
    const number = nwRoundNumberSchema.safeParse(round);
    if (!number.success) return { ok: false, message: "errors.invalidRequest" };
    result = await supabase.rpc("nw_start_round", { p_number: number.data });
  } else if (step === "pause") result = await supabase.rpc("nw_pause_round");
  else if (step === "resume") result = await supabase.rpc("nw_resume_round");
  else if (step === "convert") result = await supabase.rpc("nw_convert_round");
  else return { ok: false, message: "errors.invalidRequest" };
  if (result.error) return nwFailure(result.error);

  refresh();
  return { ok: true, data: undefined, message: `nw.admin.round.done.${step}` };
}

export async function resetNwGame(confirm: string): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_reset_game", { p_confirm: confirm });
  if (error) return nwFailure(error);

  refresh();
  return { ok: true, data: undefined, message: "nw.admin.reset.done" };
}

export async function setNwBooth(booth: string, round: number, open: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const parsed = nwBoothSchema.safeParse({ booth, round, open });
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_set_booth", { p_booth: parsed.data.booth, p_round: parsed.data.round, p_open: parsed.data.open });
  if (error) return nwFailure(error);

  refresh();
  return { ok: true, data: undefined };
}
