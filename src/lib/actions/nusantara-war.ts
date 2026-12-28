"use server";

import type { z } from "zod";
import { getNwCatalog, getNwPosState } from "@/lib/data/nusantara-war";
import { fieldErrorState, successState } from "@/lib/form";
import { nwFailure, nwFailureState, nwParams } from "@/lib/nusantara-war/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validations/admin";
import { nwBoothNameSchema, nwCodeSchema, nwCorrectionSchema, nwDealRequestSchema, nwPosSaveSchema } from "@/lib/validations/nusantara-war";
import type { ActionResult, FormState } from "@/types";
import type { NwBooth, NwBoothTeam, NwBoothView, NwDeal, NwPosSaved, NwPosState } from "@/types/nusantara-war";

// The nw_* functions check the post assignment, the booth and the team again. These only validate the input.

const INVALID = { ok: false, message: "errors.invalidRequest" } as const;

// The post as it is now. Null when it could not be read: what was just done still counts.
async function postState(postId: string): Promise<NwPosState | null> {
  return getNwPosState(postId).catch(() => null);
}

export async function loadNwPost(postId: string): Promise<NwPosState | null> {
  return uuidSchema.safeParse(postId).success ? postState(postId) : null;
}

export async function claimNwTeam(postId: string, code: string): Promise<ActionResult<NwPosState | null>> {
  if (!uuidSchema.safeParse(postId).success || !nwCodeSchema.safeParse(code).success) return INVALID;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_pos_claim", { p_post_id: postId, p_code: code.trim() });
  if (error) return nwFailure(error);
  return { ok: true, data: await postState(postId) };
}

export async function releaseNwTeam(postId: string, registrationId: string): Promise<ActionResult<NwPosState | null>> {
  if (!uuidSchema.safeParse(postId).success || !uuidSchema.safeParse(registrationId).success) return INVALID;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_pos_release", { p_post_id: postId, p_registration_id: registrationId });
  if (error) return nwFailure(error);
  return { ok: true, data: await postState(postId) };
}

export async function saveNwPost(
  input: z.input<typeof nwPosSaveSchema>,
): Promise<ActionResult<{ results: NwPosSaved[]; state: NwPosState | null }>> {
  const parsed = nwPosSaveSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const { key, postId, outcomes } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("nw_pos_save", { p_key: key, p_post_id: postId, p_outcomes: outcomes });
  if (error) return nwFailure(error);
  return { ok: true, data: { results: (data as unknown as { results: NwPosSaved[] }).results, state: await postState(postId) } };
}

export async function requestNwCorrection(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = nwCorrectionSchema.safeParse({
    resultId: formData.get("resultId"),
    outcome: formData.get("outcome"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) return fieldErrorState(parsed.error);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("nw_pos_request_correction", {
    p_result_id: parsed.data.resultId,
    p_outcome: parsed.data.outcome,
    p_reason: parsed.data.reason,
  });
  return error ? nwFailureState(error) : successState("nw.post.correctionSent");
}

// The booth's prices and regions, and the team standing at it when a code is given.
export async function openNwBooth(booth: NwBooth, code: string | null): Promise<ActionResult<NwBoothView>> {
  if (!nwBoothNameSchema.safeParse(booth).success || (code !== null && !nwCodeSchema.safeParse(code).success)) return INVALID;
  const supabase = await createSupabaseServerClient();
  const [catalog, team] = await Promise.all([
    getNwCatalog(booth).catch(() => null),
    code === null ? null : supabase.rpc("nw_booth_team", { p_booth: booth, p_code: code.trim() }),
  ]);
  if (team?.error) return nwFailure(team.error);
  if (!catalog) return { ok: false, message: "errors.generic" };
  return { ok: true, data: { catalog, team: (team?.data as unknown as NwBoothTeam | undefined) ?? null } };
}

async function runDeal(deal: NwDeal, key: string, team: string) {
  const supabase = await createSupabaseServerClient();
  const who = { p_key: key, p_registration_id: team };
  switch (deal.type) {
    case "region_buy":
      return supabase.rpc("nw_region_buy", { ...who, p_region_id: deal.regionId, p_expected_value: deal.price });
    case "region_sell":
      return supabase.rpc("nw_region_sell", { ...who, p_region_id: deal.regionId, p_expected_value: deal.price, p_expected_sell_pct: deal.sellPct });
    case "item_trade":
      return supabase.rpc("nw_item_trade", {
        ...who,
        p_item_id: deal.itemId,
        p_qty: deal.qty,
        p_expected_price: deal.price,
        p_expected_sell_pct: deal.sellPct,
      });
    case "asset_trade":
      return supabase.rpc("nw_asset_trade", { ...who, p_asset_id: deal.assetId, p_units: deal.units, p_expected_price: deal.price });
    case "news_buy":
      return supabase.rpc("nw_news_buy", { ...who, p_expected_price: deal.price });
    case "attack_team":
      return supabase.rpc("nw_attack_team", { ...who, p_target_id: deal.targetId, p_items: deal.items });
    case "attack_region":
      return supabase.rpc("nw_attack_region", { ...who, p_region_id: deal.regionId, p_expected_owner_id: deal.ownerId, p_items: deal.items });
    case "shield":
      return supabase.rpc("nw_shield", { ...who, p_items: deal.items, p_region_id: deal.regionId });
    case "heal":
      return supabase.rpc("nw_heal", { ...who, p_item_id: deal.itemId, p_region_id: deal.regionId });
  }
}

// The dictionary key that tells what happened, e.g. nw.deal.done.item_sell.
function doneKey(deal: NwDeal, result: { captured?: boolean }) {
  if (deal.type === "item_trade") return deal.qty > 0 ? "item_buy" : "item_sell";
  if (deal.type === "asset_trade") return deal.units > 0 ? "asset_buy" : "asset_sell";
  if (deal.type === "attack_region" && result.captured) return "region_captured";
  return deal.type;
}

// One deal at a booth. key stays the same when the booth sends a deal again after a lost connection, so it never runs
// twice. data is the booth after the deal, or null when only that reload failed.
export async function dealNwBooth(input: z.input<typeof nwDealRequestSchema>): Promise<ActionResult<NwBoothView | null>> {
  const parsed = nwDealRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "nw.errors.invalid_input" };
  const { booth, key, registrationId, code, deal } = parsed.data;
  const { data, error } = await runDeal(deal, key, registrationId);
  if (error) return nwFailure(error);

  const result = data as Record<string, unknown>;
  const view = await openNwBooth(booth, code).catch(() => null);
  const after = view?.ok ? view.data : null;
  // This key's deal went through before and only its answer was lost: nothing was bought or used now.
  if (result.replayed) return { ok: true, data: after, message: "nw.errors.already_sent" };
  // The shield's amount is points, not money.
  const params = nwParams(deal.type === "shield" ? { points: result.amount } : result);
  return { ok: true, data: after, message: `nw.deal.done.${doneKey(deal, result)}`, params };
}
