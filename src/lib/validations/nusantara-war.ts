import { z } from "zod";

// The numbers of nw_game.settings, grouped as the admin form shows them. Rules are still [belum final], so every
// number stays editable; the limits only stop typos.
export const NW_NUMBER_SETTINGS = {
  game: [
    { key: "start_cash", min: 0, max: 10_000_000, step: 1000 },
    { key: "round_count", min: 1, max: 12, step: 1 },
    { key: "round_duration_min", min: 1, max: 240, step: 1 },
    { key: "news_price", min: 0, max: 10_000_000, step: 1000 },
    { key: "freeze_min", min: 0, max: 240, step: 1 },
  ],
  team: [
    { key: "team_max_hp", min: 1, max: 10_000, step: 1 },
    { key: "team_ko_cash_loss_pct", min: 0, max: 100, step: 1 },
    { key: "inventory_base", min: 0, max: 1000, step: 1 },
  ],
  region: [
    { key: "region_value_small", min: 0, max: 10_000_000, step: 1000 },
    { key: "region_value_medium", min: 0, max: 10_000_000, step: 1000 },
    { key: "region_value_large", min: 0, max: 10_000_000, step: 1000 },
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
    { key: "pos_win_reward", min: 0, max: 10_000_000, step: 500 },
    { key: "pos_lose_reward", min: 0, max: 10_000_000, step: 500 },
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

export const nwLeaderboardModeSchema = z.enum(["auto", "open", "closed"]);

// ----- Posts and booths -----

const smallId = z.number().int().min(1).max(32_767);
const quantity = z.number().int().min(-1000).max(1000).refine((v) => v !== 0);
const usedItems = z.record(z.string().regex(/^\d{1,5}$/), z.number().int().min(1).max(1000));

export const nwOutcomeSchema = z.enum(["win", "lose", "surrender"]);
export const nwBoothNameSchema = z.enum(NW_BOOTHS);
export const nwCodeSchema = z.string().trim().min(1).max(100);

export const nwPosSaveSchema = z.object({
  key: z.uuid(),
  postId: z.uuid(),
  outcomes: z.record(z.uuid(), nwOutcomeSchema),
});

export const nwCorrectionSchema = z.object({
  resultId: z.coerce.number().int().positive(),
  outcome: nwOutcomeSchema,
  reason: z.string().trim().min(3, "nw.post.reasonHint").max(300, "nw.post.reasonHint"),
});

// One deal at a booth. The database checks the money, the items, the owner and the booth again.
// The price on the booth's screen: the database refuses the deal when it is another one by now.
const shownPrice = z.number().int().min(0);

export const nwDealSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("region_buy"), regionId: smallId, price: shownPrice }),
  z.object({ type: z.literal("region_sell"), regionId: smallId, price: shownPrice, sellPct: shownPrice }),
  z.object({ type: z.literal("item_trade"), itemId: smallId, qty: quantity, price: shownPrice, sellPct: shownPrice }),
  z.object({ type: z.literal("asset_trade"), assetId: smallId, units: quantity, price: shownPrice }),
  z.object({ type: z.literal("news_buy"), price: shownPrice }),
  z.object({ type: z.literal("attack_team"), targetId: z.uuid(), items: usedItems }),
  z.object({ type: z.literal("attack_region"), regionId: smallId, ownerId: z.uuid(), items: usedItems }),
  z.object({ type: z.literal("shield"), regionId: smallId.optional(), items: usedItems }),
  z.object({ type: z.literal("heal"), regionId: smallId.optional(), itemId: smallId }),
]);

export const nwDealRequestSchema = z.object({
  booth: nwBoothNameSchema,
  key: z.uuid(),
  registrationId: z.uuid(),
  code: nwCodeSchema,
  deal: nwDealSchema,
});

// ----- Admin content -----

export const NW_ITEM_KINDS = ["attack", "shield", "heal"] as const;
export const NW_EVENT_TYPES = ["investment", "region_value", "system_attack", "cash_adjust"] as const;

const int = (min: number, max: number) => z.coerce.number("validation.nwNumber").int("validation.nwNumber").min(min, "validation.nwNumber").max(max, "validation.nwNumber");

export const nwItemSchema = z
  .object({
    id: z.coerce.number().int().positive().optional(),
    name: z.string().trim().min(1, "validation.nwText").max(60, "validation.nwText"),
    kind: z.enum(NW_ITEM_KINDS),
    amount: int(1, 10_000),
    isPercent: z.boolean(),
    price: int(0, 10_000_000),
    dropWeight: int(0, 1000),
    isActive: z.boolean(),
  })
  .refine((v) => !v.isPercent || v.kind === "heal", { path: ["kind"], message: "nw.admin.items.percentHint" });

export const nwAssetSchema = z.object({
  id: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, "validation.nwText").max(40, "validation.nwText"),
  basePrice: int(1, 10_000_000),
  // Shown as a percentage, stored as a fraction.
  sigmaPct: z.coerce.number("validation.nwNumber").min(0, "validation.nwNumber").max(50, "validation.nwNumber"),
});

export const nwNewsSchema = z
  .object({
    round: int(1, 12),
    title: z.string().trim().max(120, "validation.nwText"),
    body: z.string().trim().max(4000, "validation.nwText"),
  })
  .refine((v) => v.title || !v.body, { path: ["title"], message: "validation.nwText" });

export const nwRowIdSchema = z.number().int().positive();

const eventBase = {
  key: z.uuid(),
  when: z.enum(["now", "scheduled"]),
  round: int(1, 12),
  minute: z.coerce.number("validation.nwNumber").min(0, "validation.nwNumber").max(240, "validation.nwNumber"),
  announce: z.boolean(),
  announcement: z.string().trim().max(200, "validation.nwText"),
};
const pct = z.coerce.number("validation.nwNumber").gt(-100, "validation.nwNumber").max(1000, "validation.nwNumber").refine((v) => v !== 0, "validation.nwNumber");
// "all", "random" (count teams) or one team's registration id.
const target = { target: z.union([z.enum(["all", "random"]), z.uuid()]), count: int(1, 200) };

export const nwEventSchema = z
  .discriminatedUnion("type", [
    z.object({ ...eventBase, type: z.literal("investment"), assetId: int(1, 32_767), pct, durationMin: int(1, 240) }),
    // "all", "island:<name>" or "province:<name>".
    z.object({ ...eventBase, type: z.literal("region_value"), pct, area: z.string().regex(/^(all|(island|province):.{1,80})$/) }),
    z.object({ ...eventBase, ...target, type: z.literal("system_attack"), damage: int(1, 10_000) }),
    z.object({
      ...eventBase,
      ...target,
      type: z.literal("cash_adjust"),
      amount: int(-10_000_000, 10_000_000).refine((v) => v !== 0, "validation.nwNumber"),
      reason: z.string().trim().min(3, "nw.post.reasonHint").max(300, "nw.post.reasonHint"),
    }),
  ])
  .refine((v) => !v.announce || v.announcement, { path: ["announcement"], message: "validation.nwText" });

export const nwAdjustItemsSchema = z.object({
  key: z.uuid(),
  registrationId: z.uuid("validation.nwPick"),
  itemId: z.coerce.number("validation.nwPick").int().positive("validation.nwPick"),
  qty: int(-1000, 1000).refine((v) => v !== 0, "validation.nwNumber"),
  reason: z.string().trim().min(3, "nw.post.reasonHint").max(300, "nw.post.reasonHint"),
});
