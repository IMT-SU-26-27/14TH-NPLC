import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/data/auth";
import type { Team, TeamPreview, WaGroup } from "@/types/registration";

const TEAM_SELECT = `
  id, team_name, school, line_id, referral_code, rally_qr_token, status, leader_id, payment_proof_public_id, payment_submitted_at, payer_name, rejection_reason, disqualified_at, disqualification_reason, created_at,
  competition:competitions ( id, slug, name, type, min_members, max_members, fee, qris_public_id, payment_method, bank_account_number, bank_account_holder, registration_opens_at, registration_closes_at ),
  members:registration_members ( id, user_id, full_name, email, phone, nisn, is_leader, created_at, twibbon_post_url ),
  events:registration_events ( id, status, note, created_at ),
  mine:registration_members!inner ()
`;

// Every team the signed-in user belongs to; leaders are members too.
// Filtered on membership because RLS also lets admins read every team. `mine` narrows the rows, `members` still lists the whole team.
export const getMyTeams = cache(async (): Promise<Team[]> => {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("registrations")
    .select(TEAM_SELECT)
    .eq("mine.user_id", user.id)
    .order("created_at", { ascending: false })
    .order("is_leader", { referencedTable: "members", ascending: false })
    .order("created_at", { referencedTable: "members" })
    .order("created_at", { referencedTable: "events" });
  if (error) throw new Error(`Could not load your teams: ${error.message}`);
  // Before migration 20261222148500 RLS hid an inactive competition from its own teams (null join): skip those, don't crash.
  return (data as unknown as (Omit<Team, "competition"> & { competition: Team["competition"] | null })[]).filter(
    (team): team is Team => team.competition !== null,
  );
});

// The WhatsApp group of the account's competition. The database decides who gets it (my_wa_group(): a member of an
// accepted team); null otherwise, or when the competition has no link yet.
export async function getMyWaGroup(): Promise<WaGroup | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_wa_group");
  if (error) throw new Error(`Could not load the WhatsApp group: ${error.message}`);
  return data[0] ?? null;
}

// One account can be on only one team across all competitions.
export async function hasRegistration(userId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("registration_members")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw new Error(`Could not check your registration: ${error.message}`);
  return (count ?? 0) > 0;
}

export async function previewTeam(referralCode: string): Promise<TeamPreview | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("preview_team", { p_referral_code: referralCode });
  if (error) throw new Error(`Could not look up the team: ${error.message}`);
  return data?.[0] ?? null;
}
