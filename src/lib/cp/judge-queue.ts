import "server-only";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { tryTwice } from "@/lib/cp/try-twice";
import { getServerEnv } from "@/lib/server-env";
import type { JudgeQueueResult } from "@/types/cp";

// How often a waiting request asks for its turn. The wait happens here on the server, never as browser polling.
const CHECK_INTERVAL_MS = 1500;
// A slot is released when judging ends; this lease only frees it if the request died. Judging itself is bounded by
// the 120 s Judge0 deadline plus one 30 s call, so 180 s is never reached by a request that is still alive.
const LEASE_SECONDS = 180;

// The page's own check-ins wait behind the Run or Submit (Next.js sends server actions one at a time), and a device that
// is silent for 90 s loses its team to the next one, so this request checks in for it.
// shortcut: a device that dies during a Run or Submit keeps its team until that is judged. An admin can reset the device;
// if that is not enough, stop when the browser is gone.
const DEVICE_CHECK_IN_MS = 30_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Waits in cp_judge_queue until this request may use Judge0, runs `work`, then frees the slot. At most
// JUDGE0_MAX_CONCURRENT requests judge at once, in arrival order, one per team.
export async function inJudgeQueue<T>(
  registrationId: string | null,
  kind: "run" | "submit",
  work: () => Promise<T>,
): Promise<JudgeQueueResult<T>> {
  const env = getServerEnv();
  const admin = createSupabaseAdminClient();

  // The id is made here, so a second try after a dropped connection cannot join twice. A row nobody asks for would keep
  // its place at the front, and every team behind it would wait 30 s.
  const id = randomUUID();
  const { error } = await tryTwice(() => admin.from("cp_judge_queue").insert({ id, registration_id: registrationId, kind }));
  // Open only while the migration is not applied yet (PGRST205: table not found), like cp_claim_judge: the deploy can
  // reach a database before its migration does, and judging must not stop for that. Any other error refuses.
  if (error?.code === "PGRST205") return { ok: true, value: await work() };
  // 23505: the first try did reach the database.
  if (error && error.code !== "23505") {
    console.error("[cp] judge queue not reached", error);
    await admin.from("cp_judge_queue").delete().eq("id", id);
    return { ok: false, reason: "unavailable" };
  }

  const checkIn = registrationId
    ? setInterval(() => {
        void admin
          .from("team_devices")
          .update({ seen_at: new Date().toISOString() })
          .eq("registration_id", registrationId)
          .then(() => undefined);
      }, DEVICE_CHECK_IN_MS)
    : undefined;
  const giveUpAt = Date.now() + env.JUDGE_QUEUE_MAX_WAIT_SECONDS * 1000;
  try {
    for (;;) {
      const { data: place, error: slotError } = await admin.rpc("cp_take_judge_slot", {
        p_id: id,
        p_max: env.JUDGE0_MAX_CONCURRENT,
        p_lease_seconds: LEASE_SECONDS,
      });
      if (place === 0) return { ok: true, value: await work() };
      // One failed check does not cost a waiting team its place: it asks again. -1: the place itself is gone.
      if (place === -1 || Date.now() > giveUpAt) {
        console.error("[cp] judge queue left", place, slotError);
        return { ok: false, reason: place === -1 || slotError ? "unavailable" : "full" };
      }
      await sleep(CHECK_INTERVAL_MS);
    }
  } finally {
    clearInterval(checkIn);
    // A row left behind keeps its slot until the lease ends, and two of them would stop judging for every team.
    const { error: freeError } = await tryTwice(() => admin.from("cp_judge_queue").delete().eq("id", id));
    if (freeError) console.error("[cp] judge slot not freed", id, freeError);
  }
}
