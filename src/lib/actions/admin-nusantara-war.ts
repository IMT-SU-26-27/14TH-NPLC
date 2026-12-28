"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/data/auth";
import { errorState, fieldErrorState, successState } from "@/lib/form";
import { nwFailure, nwFailureState } from "@/lib/nusantara-war/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  NW_FLAG_SETTINGS,
  NW_NUMBER_SETTINGS,
  nwAdjustItemsSchema,
  nwAssetSchema,
  nwBoothSchema,
  nwEventSchema,
  nwItemSchema,
  nwLeaderboardModeSchema,
  nwNewsSchema,
  nwRoundNumberSchema,
  nwRoundSchema,
  nwRowIdSchema,
  nwSettingsSchema,
} from "@/lib/validations/nusantara-war";
import type { ActionResult, FormState } from "@/types";
import type { NwAdminAsset, NwAdminItem, NwEvent, NwRound, NwSettings } from "@/types/nusantara-war";

// The database checks the admin role again in every nw_* function; this only gives a clearer message first.
async function isAdmin() {
  return (await getCurrentUser())?.role === "admin";
}

// The fields another admin's page must keep: only what differs from the row this page showed is sent.
function changedFields<T extends object>(row: T, loaded: object | undefined): Partial<T> {
  if (!loaded) return row;
  return Object.fromEntries(Object.entries(row).filter(([key, value]) => value !== loaded[key as keyof typeof loaded])) as Partial<T>;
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

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_save_settings", { p_settings: changedFields(parsed.data, loaded) });
  if (error) return nwFailureState(error);

  refresh();
  return successState("nw.admin.settings.saved");
}

export async function updateNwRound(loaded: Pick<NwRound, "duration_sec" | "value_multiplier">, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwRoundSchema.safeParse({
    number: formData.get("number"),
    durationMin: formData.get("durationMin"),
    multiplier: formData.get("multiplier"),
  });
  if (!parsed.success) return fieldErrorState(parsed.error);

  const { number, durationMin, multiplier } = parsed.data;
  const supabase = await createSupabaseServerClient();
  // The one this admin left alone is not sent, so another admin's change to it stays.
  const { error } = await supabase.rpc("nw_update_round", {
    p_number: number,
    p_duration_min: durationMin * 60 === loaded.duration_sec ? undefined : durationMin,
    p_multiplier: multiplier === loaded.value_multiplier ? undefined : multiplier,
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
  return { ok: true, data: undefined, message: "nw.admin.teams.setup.done", params: { count: added } };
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
  // Also after a refusal: another admin was first, and this page still shows the round as it was.
  refresh();
  if (result.error) return nwFailure(result.error);
  return { ok: true, data: undefined, message: `nw.admin.round.step.${step}.done` };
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

export async function setNwLeaderboard(mode: string): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const parsed = nwLeaderboardModeSchema.safeParse(mode);
  if (!parsed.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_set_leaderboard", { p_mode: parsed.data });
  if (error) return nwFailure(error);

  refresh();
  return { ok: true, data: undefined };
}

// The event's own fields, the way private.nw_check_event reads them.
function eventPayload(event: NwEvent) {
  if (event.type === "investment") return { asset_id: event.assetId, target_pct: event.pct };
  if (event.type === "region_value") {
    const [scope, value] = event.area.split(":");
    return { pct: event.pct, scope, ...(value ? { scope_value: value } : {}) };
  }
  const target =
    event.target === "all"
      ? { target: "all" }
      : event.target === "random"
        ? { target: "random", count: event.count }
        : { target: "teams", registration_ids: [event.target] };
  return event.type === "system_attack" ? { damage: event.damage, ...target } : { amount: event.amount, reason: event.reason, ...target };
}

export async function saveNwEvent(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  // Fields the chosen type or time does not show are not sent; the schema drops the rest.
  const parsed = nwEventSchema.safeParse({ round: 1, minute: 0, count: 1, ...Object.fromEntries(formData), announce: formData.get("announce") === "on" });
  if (!parsed.success) return fieldErrorState(parsed.error);
  const event = parsed.data;

  const shared = {
    p_key: event.key,
    p_type: event.type,
    p_payload: eventPayload(event),
    p_announce: event.announce,
    p_announcement: event.announcement,
    ...(event.type === "investment" ? { p_duration_sec: event.durationMin * 60 } : {}),
  };
  const supabase = await createSupabaseServerClient();
  const { data, error } =
    event.when === "now"
      ? await supabase.rpc("nw_run_event", shared)
      : await supabase.rpc("nw_schedule_event", { p_round: event.round, p_start_sec: Math.round(event.minute * 60), ...shared });
  if (error) return nwFailureState(error);

  refresh();
  // This key was saved before and only its answer was lost: what the form holds now was not saved.
  if ((data as { replayed?: boolean }).replayed) return successState("nw.errors.already_sent");
  return successState(event.when === "now" ? "nw.admin.events.ran" : "nw.admin.events.scheduled");
}

export async function endNwEvent(eventId: number, action: "cancel" | "stop"): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const id = nwRowIdSchema.safeParse(eventId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(action === "stop" ? "nw_stop_event" : "nw_cancel_event", { p_event_id: id.data });
  if (error) return nwFailure(error);

  refresh();
  return { ok: true, data: undefined };
}

export async function saveNwItem(loaded: NwAdminItem | undefined, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwItemSchema.safeParse({
    ...Object.fromEntries(formData),
    id: formData.get("id") || undefined,
    isPercent: formData.get("isPercent") === "on",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return fieldErrorState(parsed.error);
  const { id, isPercent, dropWeight, isActive, ...item } = parsed.data;

  const row = { ...item, is_percent: isPercent, drop_weight: dropWeight, is_active: isActive };
  const supabase = await createSupabaseServerClient();
  const { data, error } = id
    ? await supabase.from("nw_items").update({ id, ...changedFields(row, loaded) }).eq("id", id).select("id")
    : // New items go under the ones that came with the game.
      await supabase.from("nw_items").insert({ ...row, sort: 100 }).select("id");
  if (error) return nwFailureState(error);
  if (data.length === 0) return errorState("errors.changedElsewhere");

  refresh();
  return successState("nw.admin.items.saved");
}

export async function saveNwAsset(loaded: NwAdminAsset, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwAssetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorState(parsed.error);
  const { id, name, basePrice, sigmaPct } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { count, error: roundsError } = await supabase.from("nw_rounds").select("number", { count: "exact", head: true }).neq("status", "pending");
  if (roundsError) return nwFailureState(roundsError);
  // Before the first round the price starts at the base price. After that the market decides.
  const start = count === 0 && basePrice !== loaded.base_price ? { current_price: basePrice } : {};
  const { data, error } = await supabase
    .from("nw_assets")
    .update({ id, ...changedFields({ name, base_price: basePrice, sigma: Number((sigmaPct / 100).toFixed(4)) }, loaded), ...start })
    .eq("id", id)
    .select("id");
  if (error) return nwFailureState(error);
  if (data.length === 0) return errorState("errors.changedElsewhere");

  refresh();
  return successState("nw.admin.assets.saved");
}

// Empty title and text: the round has no news, and the booth sells none. loadedAt: when the news this page showed was
// saved; null when there was none.
export async function saveNwNews(loadedAt: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwNewsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorState(parsed.error);
  const { round, title, body } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const news = supabase.from("nw_news");
  const row = { round, title, body, updated_at: new Date().toISOString() };
  if (title || loadedAt) {
    const { data, error } = await (!loadedAt
      ? news.insert(row).select("round")
      : (title ? news.update(row) : news.delete()).eq("round", round).eq("updated_at", loadedAt).select("round"));
    if (error && error.code !== "23505") return nwFailureState(error);
    if (!data?.length) return errorState("nw.admin.news.changedElsewhere");
  }

  refresh();
  return successState(title ? "nw.admin.news.saved" : "nw.admin.news.deleted");
}

export async function resolveNwCorrection(correctionId: number, apply: boolean): Promise<ActionResult> {
  if (!(await isAdmin())) return NOT_ADMIN;
  const id = nwRowIdSchema.safeParse(correctionId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_resolve_correction", { p_correction_id: id.data, p_apply: apply === true, p_note: "" });
  // Also after a refusal: another admin already answered it.
  refresh();
  if (error) return nwFailure(error);
  return { ok: true, data: undefined };
}

export async function adjustNwItems(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN.message);
  const parsed = nwAdjustItemsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorState(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_adjust_items", {
    p_key: parsed.data.key,
    p_registration_id: parsed.data.registrationId,
    p_item_id: parsed.data.itemId,
    p_qty: parsed.data.qty,
    p_reason: parsed.data.reason,
  });
  if (error) return nwFailureState(error);

  refresh();
  if ((data as { replayed?: boolean }).replayed) return successState("nw.errors.already_sent");
  return successState("nw.admin.adjust.saved");
}
