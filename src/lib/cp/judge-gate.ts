import "server-only";
import { getServerEnv } from "@/lib/server-env";

// One Run and one Submit per user at a time, held in this server process. A flood of parallel requests from one
// account is refused here after the session check, before the problem, access, device and DQ queries and the
// cp_claim_judge call, so it no longer turns into thousands of database calls on the shared host.
// shortcut: best-effort only. It holds on prod (one container); on Vercel each instance has its own set, so there the
// database claim (cp_claim_judge) stays the real limit. It never replaces that claim.
const busy = new Map<string, number>();

// An entry older than this counts as free: a request ends after at most the queue wait plus one judging (bounded by the
// 180 s queue lease), and on Vercel an invocation killed at maxDuration never runs `finally`, which would otherwise
// hold the key until the instance is recycled.
const JUDGING_MAX_MS = 180_000;

export async function withJudgeGate<T>(key: string, busyResult: T, work: () => Promise<T>): Promise<T> {
  const staleMs = getServerEnv().JUDGE_QUEUE_MAX_WAIT_SECONDS * 1000 + JUDGING_MAX_MS;
  const since = busy.get(key);
  if (since !== undefined && Date.now() - since < staleMs) return busyResult;
  const started = Date.now();
  busy.set(key, started);
  try {
    return await work();
  } finally {
    // A request that ran past the stale time may have been replaced by a newer one: only remove its own entry.
    if (busy.get(key) === started) busy.delete(key);
  }
}
