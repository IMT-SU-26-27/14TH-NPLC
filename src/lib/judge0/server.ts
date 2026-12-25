import "server-only";
import { getServerEnv } from "@/lib/server-env";
import { rerunJudgeFailures } from "@/lib/judge0/verdict";
import type { CpLanguage, Judge0Result, Judge0Run } from "@/types/cp";

// Language ids on the self-hosted Judge0 (GET /languages). Java sources must declare `public class Main`.
export const JUDGE0_LANGUAGE_ID: Record<CpLanguage, number> = {
  python: 71, // Python (3.8.1)
  cpp: 54, // C++ (GCC 9.2.0)
  java: 62, // Java (OpenJDK 13.0.1)
};

const BATCH_SIZE = 20; // max_submission_batch_size on the server
// One poll per second per in-flight submission. Judge0 serves only
// RAILS_SERVER_PROCESSES * RAILS_MAX_THREADS requests at a time (4 on a 2-core host),
// so polling twice a second starved the API once a dozen teams submitted together.
const POLL_INTERVAL_MS = 1000;
const JUDGING_TIMEOUT_MS = 120_000;

export class Judge0Error extends Error {}

// Long enough to upload a batch of 20 large inputs, far below the judging deadline.
const JUDGE0_CALL_TIMEOUT_MS = 30_000;

const b64 = (text: string) => Buffer.from(text, "utf8").toString("base64");
const unb64 = (text: string | null | undefined) => (text ? Buffer.from(text, "base64").toString("utf8") : "");
// For text that is saved: Postgres cannot hold a NUL character, and a program may print one.
const unb64Saved = (text: string | null | undefined) => unb64(text).replaceAll("\0", "");

const didNotAnswer = (path: string) => (error: unknown): never => {
  throw new Judge0Error(`Judge0 ${path} did not answer: ${error instanceof Error ? error.name : "unknown"}`);
};

async function judge0<T>(path: string, init?: RequestInit): Promise<T> {
  const env = getServerEnv();
  // Bounds every call: a stalled connection would otherwise wait for undici's 300 s timeouts, past the judging deadline.
  const response = await fetch(`${env.JUDGE0_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", "X-Auth-Token": env.JUDGE0_AUTH_TOKEN, ...init?.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(JUDGE0_CALL_TIMEOUT_MS),
  }).catch(didNotAnswer(path));
  if (!response.ok) throw new Judge0Error(`Judge0 ${path} answered ${response.status}`);
  // The timeout also covers reading the body, so a stall there is a Judge0 failure too, not a generic error.
  return (response.json() as Promise<T>).catch(didNotAnswer(path));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs every input against the same program and waits for all results.
// Expected output is NOT sent: we compare ourselves, so status 3 means "ran without error".
export async function runOnJudge0(runs: Judge0Run[]): Promise<Judge0Result[]> {
  // Shared with the rerun: the queue's lease (judge-queue.ts) covers one deadline, not two.
  const deadline = Date.now() + JUDGING_TIMEOUT_MS;
  return rerunJudgeFailures(await runBatch(runs, deadline), (indexes) => runBatch(indexes.map((i) => runs[i]), deadline));
}

async function runBatch(runs: Judge0Run[], deadline: number): Promise<Judge0Result[]> {
  const tokens: string[] = [];
  for (let i = 0; i < runs.length; i += BATCH_SIZE) {
    if (Date.now() > deadline) throw new Judge0Error("Judge0 took too long to answer");
    const chunk = runs.slice(i, i + BATCH_SIZE).map((run) => ({
      source_code: b64(run.sourceCode),
      language_id: JUDGE0_LANGUAGE_ID[run.language],
      // Judge0 compiles C++ without optimisation, which makes STL code several times slower.
      ...(run.language === "cpp" && { compiler_options: "-O2" }),
      // Test files saved on Windows end their lines with \r\n, and C++'s getline would keep the \r.
      stdin: b64(run.stdin.replace(/\r\n?/g, "\n")),
      cpu_time_limit: run.cpuTimeLimitSeconds,
      wall_time_limit: Math.min(20, run.cpuTimeLimitSeconds * 3 + 1),
      memory_limit: run.memoryLimitKb,
    }));
    const created = await judge0<{ token?: string; error?: string }[]>("/submissions/batch?base64_encoded=true", {
      method: "POST",
      body: JSON.stringify({ submissions: chunk }),
    });
    for (const item of created) {
      if (!item.token) throw new Judge0Error(item.error ?? "Judge0 rejected a submission");
      tokens.push(item.token);
    }
  }

  const results = new Map<string, Judge0Result>();
  while (results.size < tokens.length) {
    if (Date.now() > deadline) throw new Judge0Error("Judge0 took too long to answer");
    await sleep(POLL_INTERVAL_MS);
    const pending = tokens.filter((t) => !results.has(t));
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      const ids = pending.slice(i, i + BATCH_SIZE).join(",");
      // One failed poll loses nothing: the tests keep running, so ask again until the deadline.
      const answer = await judge0<{
        submissions: {
          token: string;
          status: { id: number };
          time: string | null;
          memory: number | null;
          stdout: string | null;
          stderr: string | null;
          compile_output: string | null;
          message: string | null;
        }[];
      }>(`/submissions/batch?tokens=${ids}&base64_encoded=true&fields=token,status,time,memory,stdout,stderr,compile_output,message`).catch(() => null);
      for (const s of answer?.submissions ?? []) {
        if (s.status.id <= 2) continue; // in queue / processing
        results.set(s.token, {
          statusId: s.status.id,
          timeSeconds: s.time === null ? null : Number(s.time),
          memoryKb: s.memory,
          stdout: unb64(s.stdout),
          stderr: unb64Saved(s.stderr),
          compileOutput: unb64Saved(s.compile_output),
          message: unb64(s.message),
        });
      }
    }
  }

  return tokens.map((t) => results.get(t)!);
}
