"use server";

import { updateTag } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdmin, NOT_ADMIN } from "@/lib/data/auth";
import { CONTENT_TAG } from "@/lib/data/content";
import { databaseErrorMessage, errorState, fieldErrorState, successState } from "@/lib/form";
import { aboutContentSchema, timelineEventSchema } from "@/lib/validations/content";
import { uuidSchema } from "@/lib/validations/admin";
import type { ActionResult, FormState } from "@/types";

export async function saveAboutContent(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN);
  const parsed = aboutContentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrorState(parsed.error);
  const c = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("site_content")
    .update({ about_body_id: c.aboutBodyId, about_body_en: c.aboutBodyEn })
    .eq("id", true)
    .eq("updated_at", c.updatedAt)
    .select("id");
  if (error) return errorState(databaseErrorMessage(error));
  // Nothing is reloaded, so the text just typed stays in the form.
  if (data.length === 0) return errorState("errors.changedElsewhere");

  updateTag(CONTENT_TAG);
  return successState("admin.content.saved");
}

export async function saveTimelineEvent(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return errorState(NOT_ADMIN);
  const parsed = timelineEventSchema.safeParse({
    id: formData.get("id") || undefined,
    updatedAt: formData.get("updatedAt") ?? "",
    startsOn: formData.get("startsOn"),
    endsOn: formData.get("endsOn") ?? "",
    titleId: formData.get("titleId"),
    titleEn: formData.get("titleEn"),
    descriptionId: formData.get("descriptionId") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    competitionType: formData.get("competitionType") ?? "all",
  });
  if (!parsed.success) return fieldErrorState(parsed.error);
  const e = parsed.data;
  const row = {
    starts_on: e.startsOn,
    ends_on: e.endsOn,
    title_id: e.titleId,
    title_en: e.titleEn,
    description_id: e.descriptionId,
    description_en: e.descriptionEn,
    competition_type: e.competitionType,
  };

  const supabase = await createSupabaseServerClient();
  const { data, error } = e.id
    ? await supabase.from("timeline_events").update(row).eq("id", e.id).eq("updated_at", e.updatedAt).select("id")
    : await supabase.from("timeline_events").insert(row).select("id");
  if (error) return errorState(databaseErrorMessage(error));
  if (data.length === 0) return errorState("errors.changedElsewhere");

  updateTag(CONTENT_TAG);
  return successState("admin.content.eventSaved");
}

export async function deleteTimelineEvent(eventId: string): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, message: NOT_ADMIN };
  const id = uuidSchema.safeParse(eventId);
  if (!id.success) return { ok: false, message: "errors.invalidRequest" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("timeline_events").delete().eq("id", id.data);
  if (error) return { ok: false, message: databaseErrorMessage(error) };

  updateTag(CONTENT_TAG);
  return { ok: true, data: undefined, message: "admin.content.eventDeleted" };
}
