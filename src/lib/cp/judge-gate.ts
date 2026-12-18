import "server-only";

// One Run and one Submit per user at a time, held in this server process. A flood of parallel requests from one
// account is refused here after the session check, before the problem, access, device and DQ queries and the
// cp_claim_judge call, so it no longer turns into thousands of database calls on the shared host.
// shortcut: best-effort only. It holds on prod (one container); on Vercel each instance has its own set, so there the
// database claim (cp_claim_judge) stays the real limit. It never replaces that claim.
const busy = new Set<string>();

export async function withJudgeGate<T>(key: string, busyResult: T, work: () => Promise<T>): Promise<T> {
  if (busy.has(key)) return busyResult;
  busy.add(key);
  try {
    return await work();
  } finally {
    busy.delete(key);
  }
}
