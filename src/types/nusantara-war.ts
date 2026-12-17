import type { z } from "zod";
import type { Enums, Tables } from "@/types/database";
import type { Locale } from "@/types/i18n";
import type { NW_NUMBER_SETTINGS, nwSettingsSchema } from "@/lib/validations/nusantara-war";

export type NwSettings = z.infer<typeof nwSettingsSchema>;
export type NwSettingGroup = keyof typeof NW_NUMBER_SETTINGS;
export type NwBooth = Enums<"nw_booth">;
export type NwRoundStatus = Enums<"nw_round_status">;

export type NwRound = Pick<
  Tables<"nw_rounds">,
  "number" | "duration_sec" | "value_multiplier" | "status" | "clock_offset_sec" | "clock_anchor" | "started_at"
>;

export type NwAdminTeam = Pick<Tables<"nw_teams">, "registration_id" | "code" | "cash" | "hp" | "shield"> & {
  team_name: string;
  school: string | null;
  qr_token: string;
};

export type NwAdminState = {
  settings: NwSettings;
  currentRound: number | null;
  rounds: NwRound[];
  teams: NwAdminTeam[];
  // Booths closed for a round. A booth without a row is open.
  closedBooths: { booth: NwBooth; round: number }[];
};

export type NwRoundControlProps = { rounds: NwRound[]; currentRound: number | null };
export type NwRoundClockProps = { round: NwRound };
export type NwRoundsTableProps = { rounds: NwRound[] };
export type NwRoundRowProps = { round: NwRound };
export type NwTeamsCardProps = { teams: NwAdminTeam[]; started: boolean; maxHp: number; lang: Locale };
export type NwBoothsCardProps = { rounds: NwRound[]; closedBooths: NwAdminState["closedBooths"] };
export type NwSettingsFormProps = { settings: NwSettings };
export type NwTeamCardProps = { team: NwAdminTeam; lang: Locale };
export type NwRoundStatusBadgeProps = { status: NwRoundStatus };
export type NwRoundStepButtonProps = {
  step: "start" | "pause" | "resume" | "convert";
  round?: number;
  variant?: "default" | "outline";
};
