import type { ComponentProps, ReactNode } from "react";
import type { z } from "zod";
import type { Enums, Tables } from "@/types/database";
import type { ActionResult, FieldErrors } from "@/types";
import type { Input } from "@/components/ui/input";
import type { Locale } from "@/types/i18n";
import type { NW_NUMBER_SETTINGS, nwDealSchema, nwEventSchema, nwSettingsSchema } from "@/lib/validations/nusantara-war";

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

export type NwLeaderboardMode = "auto" | "open" | "closed";

export type NwAdminState = {
  serverNow: string;
  settings: NwSettings;
  leaderboardMode: NwLeaderboardMode;
  currentRound: number | null;
  rounds: NwRound[];
  teams: NwAdminTeam[];
  // Booths closed for a round. A booth without a row is open.
  closedBooths: { booth: NwBooth; round: number }[];
  pendingCorrections: number;
  // Events of the current round that could not run.
  failedEvents: number;
};

export type NwRoundControlProps = { rounds: NwRound[]; currentRound: number | null; serverNow: string };
export type NwRoundClockProps = { round: NwRound; serverNow: string };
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
  disabled?: boolean;
};

// ----- What the nw_* functions return -----

export type NwClock =
  | { round: null; status: "pending"; server_now: string }
  | { round: number; round_count: number; status: NwRoundStatus; elapsed: number; duration: number; server_now: string };
export type NwClockRound = Pick<NwRound, "status" | "duration_sec" | "clock_offset_sec" | "clock_anchor">;

export type NwItemKind = Enums<"nw_item_kind">;
export type NwPosOutcome = Enums<"nw_pos_outcome">;
export type NwRegionSize = Enums<"nw_region_size">;
export type NwEventType = Enums<"nw_event_type">;

export type NwItem = { id: number; name: string; kind: NwItemKind; amount: number; is_percent: boolean; price: number };
export type NwOwnedItem = NwItem & { qty: number };

export type NwPosSlot = { registration_id: string; code: string; name: string; claimed_at: string; expires_at: string };
export type NwPosRecent = {
  id: number;
  outcome: NwPosOutcome;
  reward: number;
  created_at: string;
  drop_status: Enums<"nw_drop_status">;
  drop_item: string | null;
  code: string;
  name: string;
  correction: Enums<"nw_correction_status"> | null;
};
export type NwPosState = {
  post: { id: string; name: string; location: string | null; win_reward: number; lose_reward: number };
  clock: NwClock;
  slots: NwPosSlot[];
  recent: NwPosRecent[];
};
export type NwPosSaved = {
  result_id: number;
  code: string;
  name: string;
  outcome: NwPosOutcome;
  reward: number;
  drop: string | null;
  drop_status: Enums<"nw_drop_status">;
};
export type NwOutcomes = Record<string, NwPosOutcome>;

export type NwCatalogRegion = {
  id: number;
  name: string;
  island: string;
  province: string;
  size: NwRegionSize;
  value: number;
  owner_id: string | null;
  owner_code: string | null;
};
export type NwCatalog = {
  clock: NwClock;
  is_open: boolean;
  sell_pct: number;
  news_price: number;
  items: NwItem[];
  regions: NwCatalogRegion[] | null;
  teams: { registration_id: string; code: string; name: string }[] | null;
  assets: { id: number; name: string; trade_price: number }[] | null;
  next_price_change_sec: number | null;
  news: { round: number; title: string } | null;
};

export type NwTeamRegion = {
  id: number;
  name: string;
  province: string;
  size: NwRegionSize;
  value: number;
  // Only at the Defense booth and on the team's own phone.
  hp?: number;
  shield?: number;
  max_hp?: number;
};
export type NwTeamView = {
  registration_id: string;
  code: string;
  name: string;
  cash: number;
  capacity: number;
  used: number;
  items: NwOwnedItem[];
  regions: NwTeamRegion[];
  holdings: { asset_id: number; name: string; units: number }[];
  hp?: number;
  shield?: number;
  max_hp?: number;
};
export type NwBoothTeam = NwTeamView & { news_bought: boolean };
export type NwBoothView = { catalog: NwCatalog; team: NwBoothTeam | null };
export type NwDeal = z.infer<typeof nwDealSchema>;
export type NwDealHandler = (deal: NwDeal) => Promise<boolean>;

export type NwNotification = { id: number; kind: string; data: Record<string, unknown>; created_at: string };
export type NwMyTeam = NwTeamView & {
  hp: number;
  shield: number;
  max_hp: number;
  clock: NwClock;
  disqualified: boolean;
  qr_token: string;
  post: { name: string; location: string | null; explanation: string } | null;
  news: { round: number; title: string; page_ids: string[]; body: string }[];
  notifications: NwNotification[];
};
export type NwWorldRegion = Omit<NwCatalogRegion, "owner_id"> & { owner_name: string | null };
export type NwWorld = { items: NwItem[]; regions: NwWorldRegion[] };
export type NwStatus = { ready: boolean; playing: boolean };

export type NwMonitorAsset = { id: number; name: string; base_price: number; trade_price: number; ticks: [number, number][] };
export type NwMonitorState = {
  clock: NwClock;
  metric: NwSettings["leaderboard_metric"];
  leaderboard_closed: boolean;
  leaderboard: { rank: number; code: string; name: string; cash: number; score: number }[];
  ticker: { id: number; text: string; round: number | null }[];
  assets: NwMonitorAsset[];
  next_price_change_sec: number;
};

// ----- Admin content -----

export type NwAdminItem = Pick<Tables<"nw_items">, "id" | "name" | "kind" | "amount" | "is_percent" | "price" | "drop_weight" | "is_active">;
export type NwAdminAsset = Pick<Tables<"nw_assets">, "id" | "name" | "base_price" | "sigma" | "current_price">;
export type NwAdminNews = Pick<Tables<"nw_news">, "round" | "title" | "body" | "updated_at">;
export type NwAdminContent = { items: NwAdminItem[]; assets: NwAdminAsset[]; news: NwAdminNews[]; rounds: NwRound[] };
export type NwAdminEvent = Pick<
  Tables<"nw_events">,
  "id" | "round" | "type" | "source" | "start_sec" | "duration_sec" | "payload" | "status" | "announce" | "announcement" | "result"
>;
export type NwEvent = z.infer<typeof nwEventSchema>;
export type NwOption = { value: string; label: string };
export type NwEventOptions = { rounds: NwOption[]; assets: NwOption[]; islands: NwOption[]; provinces: NwOption[]; teams: NwOption[] };
export type NwAdminEvents = { events: NwAdminEvent[]; options: NwEventOptions; currentRound: number | null };
export type NwAdminCorrection = {
  id: number;
  outcome: NwPosOutcome;
  reason: string;
  status: Enums<"nw_correction_status">;
  created_at: string;
  code: string;
  post: string;
  from: NwPosOutcome;
};
export type NwAdminCorrections = { corrections: NwAdminCorrection[]; teams: NwOption[]; items: NwOption[] };

// ----- Component props -----

export type NwClockProps = { clock: NwClock; size?: "default" | "lg" };
export type NwAdminHeaderProps = { lang: Locale; current: "game" | "events" | "content" | "corrections" };
export type NwLeaderboardCardProps = { mode: NwLeaderboardMode; freezeMin: number };
export type NwPageProps = { params: Promise<{ lang: string }> };
export type NwPostPageProps = { params: Promise<{ lang: string; id: string }> };
export type NwBoothPageProps = { params: Promise<{ lang: string; booth: string }> };
export type NwPostStationProps = { initial: NwPosState; seen: number };
export type NwPostSlotProps = {
  slot: NwPosSlot;
  outcome: NwPosOutcome | undefined;
  disabled: boolean;
  onOutcome: (outcome: NwPosOutcome) => void;
  onRelease: () => void;
};
export type NwSavedResultsProps = { results: NwPosSaved[]; onNext: () => void };
export type NwPostResultsProps = { results: NwPosRecent[]; onChanged: () => void };
export type NwCorrectionDialogProps = { result: NwPosRecent; onChanged: () => void };
export type NwBoothStationProps = { booth: NwBooth; initial: NwCatalog; seen: number };
export type NwTeamSummaryProps = { team: NwBoothTeam; onNext: () => void; onReload: () => void; disabled: boolean };
export type NwBoothPanelProps = { catalog: NwCatalog; team: NwBoothTeam; disabled: boolean; onDeal: NwDealHandler };
export type NwDealButtonProps = {
  deal: NwDeal | null;
  label: string;
  description: string;
  disabled: boolean;
  onDeal: NwDealHandler;
  onDone?: () => void;
  variant?: "default" | "outline" | "destructive";
  className?: string;
};
export type NwTradeRowProps = {
  name: string;
  note?: string;
  price: number;
  sellPct: number;
  owned: number;
  maxBuy: number;
  teamName: string;
  disabled: boolean;
  // A negative quantity sells.
  dealFor: (qty: number) => NwDeal;
  onDeal: NwDealHandler;
};
export type NwTradeTableProps = { title: string; lead: string; children: ReactNode };
export type NwHealthProps = { hp: number; maxHp: number; shield: number };
export type NwItemQuantitiesProps = {
  items: NwOwnedItem[];
  value: Record<string, number>;
  disabled: boolean;
  onChange: (value: Record<string, number>) => void;
};
export type NwRegionFilterProps = {
  islands: string[];
  island: string;
  query: string;
  onIsland: (island: string) => void;
  onQuery: (query: string) => void;
};
export type NwAdminLiveProps = { seen: number };
export type NwTeamLiveProps = { registrationId: string; seen: number };
export type NwNotificationsProps = { notifications: NwNotification[] };
export type NwTeamTabsProps = { registrationId: string; notifications: NwNotification[]; assets: ReactNode; news: ReactNode };
export type NwTeamQrProps = { code: string; svg: string };
export type NwAssetGroupProps = { title: string; empty: string; rows: { key: number; name: string; note?: string; value: string }[] };
export type NwMyTeamProps = { team: NwMyTeam; lang: Locale };
export type NwWorldRegionsProps = { regions: NwWorldRegion[] };
export type NwDisplayFrameProps = { title: string; clock: NwClock; ticker: NwMonitorState["ticker"]; children: ReactNode };
export type NwMonitorProps = { state: NwMonitorState; seen: number };
export type NwPriceChartProps = { asset: NwMonitorAsset; duration: number };
export type NwRegionsDisplayProps = { regions: NwWorldRegion[]; clock: NwClock; ticker: NwMonitorState["ticker"]; seen: number };
export type NwEventFieldsProps = { type: NwEventType; options: NwEventOptions; errors: FieldErrors };
export type NwInputFieldProps = Omit<ComponentProps<typeof Input>, "name"> & { name: string; label: string; hint?: string; errors: FieldErrors };
export type NwEventFormProps = { options: NwEventOptions; currentRound: number | null };
export type NwEventsTableProps = { events: NwAdminEvent[]; options: NwEventOptions; lang: Locale };
export type NwConfirmButtonProps = {
  texts: string;
  params?: Record<string, string | number>;
  action: () => Promise<ActionResult>;
  variant?: "default" | "outline";
  size?: "default" | "sm";
};
export type NwSelectFieldProps = { name: string; label: string; items: NwOption[]; defaultValue?: string; value?: string; onValueChange?: (value: string) => void };
export type NwItemsCardProps = { items: NwAdminItem[]; lang: Locale };
export type NwItemDialogProps = { item?: NwAdminItem };
export type NwAssetsCardProps = { assets: NwAdminAsset[]; lang: Locale };
export type NwAssetDialogProps = { asset: NwAdminAsset };
export type NwNewsFormProps = { round: number; news: NwAdminNews | undefined };
export type NwCorrectionsCardProps = { corrections: NwAdminCorrection[]; lang: Locale };
export type NwAdjustItemsFormProps = { teams: NwOption[]; items: NwOption[] };
