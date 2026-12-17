import "server-only";
import { nwSettingsSchema } from "@/lib/validations/nusantara-war";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NwAdminState } from "@/types/nusantara-war";

// Everything the admin control page shows. Admin only (RLS): returns null for anyone else or before the migration.
export async function getNwAdminState(): Promise<NwAdminState | null> {
  const supabase = await createSupabaseServerClient();
  const [game, rounds, teams, booths] = await Promise.all([
    supabase.from("nw_game").select("settings, current_round").eq("id", 1).maybeSingle(),
    supabase
      .from("nw_rounds")
      .select("number, duration_sec, value_multiplier, status, clock_offset_sec, clock_anchor, started_at")
      .order("number"),
    supabase
      .from("nw_teams")
      .select("registration_id, code, cash, hp, shield, registration:registrations ( team_name, school, rally_qr_token )")
      .order("code"),
    supabase.from("nw_booth_rounds").select("booth, round").eq("is_open", false),
  ]);
  if (!game.data) return null;

  return {
    settings: nwSettingsSchema.parse(game.data.settings),
    currentRound: game.data.current_round,
    rounds: rounds.data ?? [],
    teams: (teams.data ?? []).map(({ registration, ...team }) => ({
      ...team,
      team_name: registration?.team_name ?? "",
      school: registration?.school ?? null,
      qr_token: registration?.rally_qr_token ?? "",
    })),
    closedBooths: booths.data ?? [],
  };
}
