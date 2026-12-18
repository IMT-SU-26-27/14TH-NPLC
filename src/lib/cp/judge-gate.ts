import "server-only";

// One Run and one Submit per user at a time, held in this server process. A flood of parallel requests from one
// account is refused here after the session check, before the problem, access, device and DQ queries and the
// cp_claim_judge call, so it no longer turns into thousands of database calls on the shared host.
// shortcut: best-effort only. It holds on prod (one container); on Vercel each instance has its own set, so there the
// database claim (cp_claim_judge) stays the real limit. It never replaces that claim.
const busy = new Map<string, number>();

// An entry older than this counts as free: judging ends by Judge0's 90 s deadline, and on Vercel an invocation killed
// at maxDuration never runs `finally`, which would otherwise hold the key until the instance is recycled.
const STALE_MS = 120_000;

export async function withJudgeGate<T>(key: string, busyResult: T, work: () => Promise<T>): Promise<T> {
  const since = busy.get(key);
  if (since !== undefined && Date.now() - since < STALE_MS) return busyResult;
  const started = Date.now();
  busy.set(key, started);
  try {
    return await work();
  } finally {
    // A request that ran past STALE_MS may have been replaced by a newer one: only remove its own entry.
    if (busy.get(key) === started) busy.delete(key);
  }
}
