import { z } from "zod";

// The numbers of nw_game.settings, grouped as the admin form shows them. Rules are still [belum final], so every
// number stays editable; the limits only stop typos.
export const NW_NUMBER_SETTINGS = {
  game: [
    { key: "start_cash", min: 0, max: 100_000_000, step: 1000 },
    { key: "round_count", min: 1, max: 12, step: 1 },
    { key: "round_duration_min", min: 1, max: 240, step: 1 },
    { key: "news_price", min: 0, max: 10_000_000, step: 1000 },
  ],
  team: [
    { key: "team_max_hp", min: 1, max: 10_000, step: 1 },
    { key: "team_ko_cash_loss_pct", min: 0, max: 100, step: 1 },
    { key: "inventory_base", min: 0, max: 1000, step: 1 },
  ],
  region: [
    { key: "region_value_small", min: 0, max: 100_000_000, step: 1000 },
    { key: "region_value_medium", min: 0, max: 100_000_000, step: 1000 },
    { key: "region_value_large", min: 0, max: 100_000_000, step: 1000 },
    { key: "region_hp_small", min: 1, max: 10_000, step: 1 },
    { key: "region_hp_medium", min: 1, max: 10_000, step: 1 },
    { key: "region_hp_large", min: 1, max: 10_000, step: 1 },
    { key: "inventory_bonus_small", min: 0, max: 1000, step: 1 },
    { key: "inventory_bonus_medium", min: 0, max: 1000, step: 1 },
    { key: "inventory_bonus_large", min: 0, max: 1000, step: 1 },
    { key: "region_protection_min", min: 0, max: 240, step: 1 },
    { key: "attack_region_min_owned", min: 0, max: 150, step: 1 },
    { key: "income_interval_sec", min: 10, max: 14_400, step: 1 },
    { key: "income_pct", min: 0, max: 100, step: 0.1 },
    { key: "sell_pct", min: 0, max: 100, step: 1 },
  ],
  pos: [
    { key: "pos_win_reward", min: 0, max: 100_000_000, step: 500 },
    { key: "pos_lose_reward", min: 0, max: 100_000_000, step: 500 },
    { key: "pos_drop_chance", min: 0, max: 100, step: 0.1 },
    { key: "pos_slot_timeout_min", min: 1, max: 240, step: 1 },
  ],
  market: [
    { key: "price_tick_sec", min: 1, max: 600, step: 1 },
    { key: "trade_price_interval_sec", min: 5, max: 3600, step: 1 },
    { key: "mean_reversion", min: 0, max: 1, step: 0.0001 },
    { key: "price_min_pct", min: 1, max: 100, step: 1 },
    { key: "price_max_pct", min: 100, max: 10_000, step: 1 },
    { key: "item_convert_pct", min: 0, max: 100, step: 1 },
  ],
} as const;

export const NW_FLAG_SETTINGS = ["show_attacker_name", "convert_investments_each_round"] as const;
export const NW_LEADERBOARD_METRICS = ["cash", "total_wealth"] as const;
export const NW_BOOTHS = ["region", "item", "investment", "news", "attack", "defense"] as const;

const numberFields = Object.values(NW_NUMBER_SETTINGS).flat();

function numberField(f: (typeof numberFields)[number]) {
  return z.coerce.number("validation.nwNumber").min(f.min, "validation.nwNumber").max(f.max, "validation.nwNumber")
    .refine((v) => f.step < 1 || Number.isInteger(v), "validation.nwNumber");
}

export const nwSettingsSchema = z.object({
  ...(Object.fromEntries(numberFields.map((f) => [f.key, numberField(f)])) as Record<(typeof numberFields)[number]["key"], ReturnType<typeof numberField>>),
  ...(Object.fromEntries(NW_FLAG_SETTINGS.map((key) => [key, z.boolean()])) as Record<(typeof NW_FLAG_SETTINGS)[number], z.ZodBoolean>),
  leaderboard_metric: z.enum(NW_LEADERBOARD_METRICS),
});

export const nwRoundSchema = z.object({
  number: z.coerce.number().int().min(1).max(12),
  durationMin: z.coerce.number("validation.nwNumber").int("validation.nwNumber").min(1, "validation.nwNumber").max(240, "validation.nwNumber"),
  multiplier: z.coerce.number("validation.nwNumber").gt(0, "validation.nwNumber").max(100, "validation.nwNumber"),
});

export const nwRoundNumberSchema = z.number().int().min(1).max(12);

export const nwBoothSchema = z.object({
  booth: z.enum(NW_BOOTHS),
  round: nwRoundNumberSchema,
  open: z.boolean(),
});
