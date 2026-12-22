import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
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
// JUDGE0_MAX_CONCURRENT requests judge at once, in arrival order, one per team. `work` gets the arrival time, which is
// what a submission is saved with, so the order of arrival decides, not the order judging finished.
export async function inJudgeQueue<T>(
  registrationId: string | null,
  kind: "run" | "submit",
  work: (arrivedAt: string) => Promise<T>,
): Promise<JudgeQueueResult<T>> {
  const env = getServerEnv();
  const admin = createSupabaseAdminClient();

  const { data: row, error } = await admin
    .from("cp_judge_queue")
    .insert({ registration_id: registrationId, kind })
    .select("id, arrived_at")
    .single();
  // Open only while the migration is not applied yet (PGRST205: table not found), like cp_claim_judge: the deploy can
  // reach a database before its migration does, and judging must not stop for that. Any other error refuses.
  if (error?.code === "PGRST205") return { ok: true, value: await work(new Date().toISOString()) };
  if (error || !row) return { ok: false, reason: "unavailable" };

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
        p_id: row.id,
        p_max: env.JUDGE0_MAX_CONCURRENT,
        p_lease_seconds: LEASE_SECONDS,
      });
      if (slotError || place === -1) return { ok: false, reason: "unavailable" };
      if (place === 0) return { ok: true, value: await work(row.arrived_at) };
      if (Date.now() > giveUpAt) return { ok: false, reason: "full" };
      await sleep(CHECK_INTERVAL_MS);
    }
  } finally {
    clearInterval(checkIn);
    await admin.from("cp_judge_queue").delete().eq("id", row.id);
  }
}
