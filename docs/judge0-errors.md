# Judge0 verdicts and errors

Submissions on `/cp` are judged by the self-hosted Judge0 (`JUDGE0_URL`, server-only). The server action sends the code with every test case's input, waits for all results, then compares each output itself. The expected output is never sent to Judge0, and hidden test data never reaches the browser.

Code: `src/lib/judge0/server.ts` (client), `src/lib/judge0/verdict.ts` (status mapping), `src/lib/judge0/output.ts` (output comparison), `src/lib/actions/cp.ts` (run / submit). The database scores a submission when it is saved.

## Languages

| Language | Judge0 id | Version | Notes |
|---|---|---|---|
| Python | 71 | Python 3.8.1 | Read input with `input()` / `sys.stdin`. |
| C++ | 54 | GCC 9.2.0, `-O2` | C++14 (the GCC default). Read with `cin` / `scanf`. The Judge0 server must allow compiler options (`ENABLE_COMPILER_OPTIONS`, on by default). |
| Java | 62 | OpenJDK 13.0.1 | The class **must** be `public class Main`, or compilation fails. |

The CPU and memory limits sent to Judge0 are the problem's own limits for that language (`time_limits_ms`, `memory_limits_kb`, see `src/lib/cp/time-limit.ts`). A problem without them uses `time_limit_ms` for C++, 2× that for Java and 5× for Python, and `memory_limit_kb` for all three. The wall-clock limit is 3× the CPU limit plus 1 s (max 20 s). Judge0 allows at most 512,000 KB.

## How output is compared

Before comparing, both outputs are normalised:

- Windows line endings (`\r\n`) become `\n`.
- Trailing spaces at the end of each line are ignored.
- Trailing blank lines at the end are ignored.

Then the lines are compared word by word (Kenneth, 27 Nov 2026):

- Letter case is ignored: `YES` equals `yes`.
- Where the expected word is a decimal number, any number within 10⁻⁶ absolute or relative error is accepted. Integers must match exactly.

Everything else must match, including spaces inside a line. `src/lib/judge0/output.test.ts` pins these rules.

## Verdicts

The submission's verdict is the verdict of the **first** test case that did not pass, or `accepted` when all passed. A test that Judge0 itself failed (13 or 14) runs once more. If it fails again, the whole submission is a judge failure, wherever that test is: its result is unknown, so a partial score would be too low. Each verdict is shown in a toast with the explanation below.

Error toasts have a **View guide** button. It opens the judging results guide (`src/features/cp/components/verdict-guide.tsx`) at that verdict, with its common causes and what to try. The same guide opens from the floating **?** button at the bottom right of every `/cp` page. The text lives in the dictionaries under `cp.verdict.<verdict>` (`title`, `description`, `causes`, `fixes`).

| Judge0 status | Verdict | Why it happens | What the player sees (toast) |
|---|---|---|---|
| 3 Accepted, output matches | `accepted` | The program ran within the limits and printed the expected output. | Accepted: every test passed, with the score. |
| 3 Accepted, output differs | `wrong_answer` | The program ran but printed something else. Common causes: wrong algorithm, missing edge case, extra text such as "Answer:", wrong number formatting. | Wrong answer on test N, with the sample's expected and actual output when N is a sample. |
| 4 Wrong Answer | `wrong_answer` | Not produced by our setup (we don't send expected output), kept for completeness. | Same as above. |
| 5 Time Limit Exceeded | `time_limit_exceeded` | CPU time went over the limit. Usually the algorithm's complexity is too high for the input size (for example O(n²) when n = 10⁵), an infinite loop, or waiting for input that never comes. | Time limit exceeded on test N: use a faster algorithm or check for infinite loops. |
| 7–12 Runtime Error with `memory >= memory_limit` or OOM error (`std::bad_alloc` / `MemoryError` / `OutOfMemoryError`) | `memory_limit_exceeded` | Judge0 has no dedicated MLE status; cgroup OOM kills return NZEC (exit 137) at the memory limit, and single-shot huge allocations abort with an OOM error. `verdictFor` maps both to `memory_limit_exceeded`. | Memory limit exceeded on test N: reduce array sizes or memory usage. |
| 6 Compilation Error | `compilation_error` | The code doesn't compile: syntax error, missing include/import, wrong types, or in Java a class not named `Main`. | Compilation error, with the compiler's message. |
| 7 Runtime Error (SIGSEGV) | `runtime_error_sigsegv` | Invalid memory access: array index out of bounds, null/dangling pointer, or stack overflow from deep recursion. | Runtime error (segmentation fault). |
| 8 Runtime Error (SIGXFSZ) | `runtime_error_sigxfsz` | The program wrote more output than allowed (1 MB), often from printing inside a loop by mistake. | Runtime error: output too large. |
| 9 Runtime Error (SIGFPE) | `runtime_error_sigfpe` | Arithmetic error, most often division or modulo by zero, or integer overflow in a division. | Runtime error: division by zero or invalid arithmetic. |
| 10 Runtime Error (SIGABRT) | `runtime_error_sigabrt` | The program aborted: a failed `assert`, an uncaught C++ exception, or running out of memory in `new`/`vector`. | Runtime error: the program aborted. |
| 11 Runtime Error (NZEC) | `runtime_error_nzec` | Non-zero exit code. A crashed C++ program is also reported here, with exit code 139, 136 or 134 in the message; `verdictFor` maps those to `sigsegv`, `sigfpe` and `sigabrt`. In Python and Java this is usually an uncaught exception (for example `IndexError`, `ValueError` while parsing input, `NullPointerException`). | Runtime error, with the error text when the failing test is a sample. |
| 12 Runtime Error (Other) | `runtime_error_other` | Any other crash. | Runtime error: the program crashed. |
| 13 Internal Error | `internal_error` | Judge0 itself failed; not the player's fault. | Judging failed on the server. Try again; tell the committee if it keeps happening. |
| 14 Exec Format Error | `exec_format_error` | Judge0 couldn't run the compiled program; not the player's fault. | Same as internal error. |

Network problems or Judge0 being down (no answer within 120 s) show "The judge is not available right now", and nothing is recorded.

## Scoring

```
score = points × passed / total
```

Only a team's best score per problem counts. Time and memory never change the score: they break ties on the leaderboard, counting accepted runs only (the slowest test's CPU time and the highest memory use). A wrong submission costs `cp_sessions.wrong_penalty`, which is 0 by default. Details: `docs/database.md`, Scoring.

## Load limits

Every test case is sent to Judge0 as its own submission, so one click on **Submit** costs as many jobs as the problem has test cases. That is why a problem may hold at most **10 test cases** (`CP_MAX_TEST_CASES` in `src/lib/validations/cp.ts`, enforced in the admin form and again on the server). A problem that needs more coverage should pack several cases into one input (a leading `T`): one job instead of ten.

The judge runs on the same 2-core host as the web app and Supabase, so the server side is tuned to match:

| Setting | Value | Why |
|---|---|---|
| `COUNT` (`judge0.conf`) | 2 | One worker per core. The default is `2 × nproc`, and four programs fighting over two cores inflates the measured CPU time, which shows up as false *Time Limit Exceeded* and unfair runtimes (a tie-break). |
| `MAX_QUEUE_SIZE` (`judge0.conf`) | 5000 | The default 100 is reached by ten teams submitting a 10-case problem at once; Judge0 then rejects submissions and the player sees "the judge is not available right now". |
| `POLL_INTERVAL_MS` (`server.ts`) | 1000 | Judge0 serves only `RAILS_SERVER_PROCESSES × RAILS_MAX_THREADS` requests at a time (4 on this host). Polling every 500 ms starved the API once a dozen teams submitted together. |
| `submission_cooldown_seconds` (`cp_sessions`) | 15 | Caps how fast the field can fill the queue. |

A flood from one account is stopped in two layers before it reaches Judge0:

1. **In-process gate** (`src/lib/cp/judge-gate.ts`): one Run and one Submit per user at a time, checked right after the session. A parallel request is refused with "still being judged" before the problem, access, device and disqualification queries, so 500 requests cost about 1,000–1,500 calls (proxy session refresh, `auth.getUser()` and the `profiles` read) instead of 2,500–4,500. It lives in the server's memory: exact on prod (one container), best-effort on Vercel (one set per instance). An entry older than the longest queue wait plus 180 s counts as free, so a stalled request never locks a user out for good.
2. **Database claim** (`cp_claim_judge`): one Run per 5 s and one Submit per `max(cooldown, 5 s)` per team, atomic across every instance and every member of the team. This is the real limit.

Requests that pass both layers wait in the **web-side judge queue** (`cp_judge_queue`, `src/lib/cp/judge-queue.ts`) before they reach Judge0:

- At most `JUDGE0_MAX_CONCURRENT` Runs and Submits are in Judge0 at once (default 2, matching `COUNT=2` on the SU VPS). The rest wait in arrival order, one judging per team. Raise it only together with Judge0's worker count, after a load test.
- The wait happens in the server action (one database check every 1.5 s), not in the browser. The 120 s Judge0 deadline starts when a request gets its slot, so a long queue no longer ends in "judge unavailable".
- A request that waits longer than `JUDGE_QUEUE_MAX_WAIT_SECONDS` (default 150, so that with 120 s of judging it stays under Vercel's 300 s limit; prod can set more as a repository variable, and the reverse proxy in front of it must wait at least that long plus 120 s) gives up with "queue very busy". Nothing is recorded and the team's cooldown is released.
- A submission is saved with its arrival time, so the deadline and the order of a team's submissions count from when it arrived (the first line of the server action, before the checks and the queue). The database keeps it if it arrived before the end and is saved within 15 minutes of it.

## Server requirement: cgroup v1

Judge0 1.13 runs code inside `isolate`, which needs **cgroup v1**. On a host using cgroup v2 (the default on recent Ubuntu/Debian), every submission returns **Internal Error** with the message `No such file or directory @ rb_sysopen - /box/script.py`.

Fix on the Judge0 server (needs root and a reboot):

```bash
sudo sed -i 's/^GRUB_CMDLINE_LINUX="/GRUB_CMDLINE_LINUX="systemd.unified_cgroup_hierarchy=0 /' /etc/default/grub
sudo update-grub
sudo reboot
# after the reboot, restart Judge0
docker compose up -d
```

Check with a test submission: `print(1)` in Python must return status 3 with output `1`.

## Load test

`scripts/cp-load-test.mjs` presses Run or Submit for many seeded DEV teams at the same moment, through the real site, and records the time to a verdict and every refusal. It signs in the `e2e-cp-NN@nplc.test` accounts from `docs/dev-seed-cp.md` and stops if fewer than the largest stage can sign in (Supabase Auth limits sign-ins per IP, so a big stage may need a pause and a rerun). DEV has 19 active seeded teams; seeding more needs the Koor Tech's OK, because Event's own test teams live in the same competition. On nplc14 the in-process gate is split across Vercel instances, so a "1 judged" burst result there comes from `cp_claim_judge`.

**Every judged request runs on the SU Judge0, which also serves production. Run it only in a window the Koor SU Tech has agreed to**, and watch `docker stats` for `judge0-*`, `nplc-web` and `supabase-db` while it runs. The script refuses production hosts.

```bash
# 10, then 30, then 50 teams submit at once, 20 s apart
pnpm load:cp --base https://nplc14.vercel.app --confirm https://nplc14.vercel.app \
  --problem <cp_problems.id> --code solution.py --language python --teams 10,30,50

# one team floods: 500 parallel Runs should give 1 judged and 499 refused
pnpm load:cp --base https://nplc14.vercel.app --confirm https://nplc14.vercel.app \
  --problem <cp_problems.id> --code solution.py --kind run --teams 1 --burst 500
```

It prints a summary per stage and writes every request to a JSON log (`--out`). The Server Action id is read from the contest page; if that fails, pass `--submit-action` or `--run-action`.
