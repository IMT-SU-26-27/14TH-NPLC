# Database

The schema is defined in [`supabase/migrations/`](../supabase/migrations/). Starting data is in [`supabase/seed.sql`](../supabase/seed.sql): the two competitions, the timeline, and the CP and Rally sessions, with the real values. It is safe to re-run and contains no CP problems; create those in Admin.

| Migration | What it does |
|---|---|
| `20261015000000_init_schema.sql` | Tables, functions, RLS policies, realtime publication |
| `20261015010000_fix_anon_competitions_read.sql` | Splits the competitions read policy so logged-out visitors don't call `private.is_admin()` (which anon may not execute) |
| `20261015053318_pay_first_and_site_content.sql` | A team is created together with its payment proof, as `under_review`; the minimum team size is checked when an admin accepts. Adds `site_content` and `timeline_events` for the homepage |
| `20261015053911_grant_site_content.sql` | Table privileges for `site_content` and `timeline_events` |
| `20261015062311_competition_payment_method.sql` | `competitions.payment_method` (`qris` or `bank_transfer`), `bank_account_number` and `bank_account_holder` |
| `20261016000000_cp_pause_and_difficulty_enums.sql` | Adds `paused` to `cp_session_status` and the `cp_difficulty` enum (own migration: new enum values must be committed before use) |
| `20261016000100_cp_pause_and_difficulty.sql` | Contest pause/resume (`paused_at`, `paused_seconds`, trigger), `cp_problems.difficulty`, `admin_save_problem` takes `difficulty` |
| `20261016120000_push_subscriptions.sql` | `push_subscriptions` for web push notifications |
| `20261016130000_cp_leaderboard_freeze.sql` | Leaderboard freeze (`cp_sessions.leaderboard_frozen_at`, `cp_leaderboard_snapshots`) and hiding the leaderboard from participants after the contest ends |
| `20261016140000_cp_contest_duration.sql` | `cp_sessions.duration_seconds`; the end time is set from it on start, submissions are refused after it, and `cp_finish_if_time_up()` ends the contest |
| `20261031120000_one_competition_per_account.sql` | An account, NISN or email can be on only one team across all competitions |
| `20261031130000_team_school_and_line_id.sql` | `registrations.school` and `line_id` |
| `20261031140000_twibbon_proofs.sql` | `competitions.twibbon_url` and `registration_members.twibbon_proof_*`; `preview_team` returns `twibbon_url` |
| `20261031150000_rally_lo_role_enum.sql` | Adds the role `lo` (own migration: new enum values must be committed before use) |
| `20261031150100_rally_posts.sql` | `rally_posts` and `rally_post_assignments`; an LO account cannot join a team |
| `20261031160000_rally_results.sql` | `registrations.rally_qr_token`, `rally_results`, `rally_result_log` and the functions to look up, record, undo, correct and delete results |
| `20261031170000_rally_result_corrected_by.sql` | `rally_results.corrected_by` and `corrected_at`: an admin correction keeps the original recorder |
| `20261031180000_rally_sessions_and_leaderboard.sql` | `rally_sessions`, `rally_scores` and `rally_leaderboard_snapshots` |
| `20261107120000_competition_sort_order.sql` | `competitions.sort_order` (lowest first) for the display order on the landing and register pages; Competitive Programming 1, the logic competition 2 |
| `20261108120000_line_id_optional.sql` | `create_registration` no longer requires a LINE ID (only the school); the `line_id` column and older values stay, new teams store none |
| `20261108130000_twibbon_post_url.sql` | `registration_members.twibbon_post_url` (link to the Instagram post, checked format); `create_registration` and `join_team` take `p_twibbon_post_url` and accept that link (or an older screenshot) as the twibbon proof |
| `20261109100000_competition_description_en.sql` | `competitions.description_en`: the English description for the `/en` pages; empty means the Indonesian `description` is shown |
| `20261109120000_team_quota_and_wa_group.sql` | `competitions.max_teams` (team quota, null = no limit; every team that is not rejected counts) enforced in `create_registration` and when a rejected team comes back, with the competition row locked; `competitions.wa_group_url` (participants' WhatsApp group), hidden from the API by column privileges; `competition_team_counts()`, `my_wa_group()`, `admin_competition_wa_group_url()` |
| `20261109140000_timeline_event_competition.sql` | `timeline_events.competition_type` (null = every competition): which competition an event is for, so an accepted team's dashboard shows its own next date |
| `20261110090000_lock_accepted_team_members.sql` | Only admins delete a registration (the leader no longer can, in any status). Leaving a team or removing a member is closed once the team is `accepted` (`private.registration_accepted`); admins can still change members |
| `20261110180000_cp_submission_cooldown_default.sql` | The default submission cooldown goes from 10 to 15 seconds |
| `20261110200000_members_admin_only.sql` | Only admins remove a member, in every status: leaders no longer remove members and members no longer leave (policy "members: admin removes"). `private.registration_accepted` is dropped. Joining with the code is unchanged |
| `20261110210000_registration_events_without_realtime.sql` | `registration_events` leaves the `supabase_realtime` publication: realtime is for the CP and Rally contests only. The dashboard and the admin registrations list refresh when the tab is opened again (at most every 30 s) or with "Muat ulang" |
| `20261110220000_auto_freeze_leaderboards.sql` | The participants' leaderboard (CP and Rally) closes on its own `private.leaderboard_freeze_minutes()` (60 here, 15 since `20261222100000`) before the end: `cp_sessions.scheduled_end_at`, and the new `rally_sessions.scheduled_end_at` set in Admin → Rally. New columns `leaderboard_frozen_auto` and `leaderboard_released_at` on both session tables; `cp_leaderboard_freeze_check()` / `rally_leaderboard_freeze_check()` for the pages |
| `20261113100000_cp_guidebook_scoring.sql` | CP scoring follows the Programming guidebook: Accepted earns the problem's points once, every other submission costs `cp_sessions.wrong_penalty` (default 10; compile errors only while `penalize_compile_error`, judge failures never), and an Accepted on a solved problem is "Yes – Solved" (`cp_submissions.already_solved`, no points, a faster run replaces the problem's runtime and memory). Drops `cp_submissions.efficiency` and `last_improved_at`; `cp_problem_scores.best_score` becomes `points` with `wrong_attempts`, `solved_at`, `best_time_ms`, `best_memory_kb`; `cp_scores` and snapshots get `total_runtime_ms`, `total_memory_kb`. The database scores each submission (`cp_submissions_score` trigger). Existing submissions are rescored |
| `20261113120000_cp_focus_events.sql` | `cp_focus_events`: every time a participant leaves the contest page during a live contest (`tab_hidden`, `window_blur`, `fullscreen_exit`), with when they came back; `admin_cp_focus_summary()` for Admin → CP → Activity |
| `20261113140000_team_disqualification.sql` | Team disqualification on `registrations` (`disqualified_at`, `disqualification_reason`, `disqualified_by`; admins only, reason required): blocks new CP submissions and new Rally results, and hides the team from the participants' CP and Rally leaderboards (live and frozen). `private.is_disqualified()` |
| `20261113160000_cp_leaderboard_problem_status.sql` | `cp_scores.problems` and `cp_leaderboard_snapshots.problems`: each team's result per problem (`{"<problem id>": {"solved": bool, "wrong": n}}`) for the leaderboard columns; kept by `cp_apply_score` through `private.cp_problem_status()` and copied into freeze snapshots |
| `20261113180000_cp_scores_school.sql` | `cp_scores.school` and `cp_leaderboard_snapshots.school`: the team's school for the leaderboard (participants cannot read other teams' registrations). Filled from `registrations` by the `cp_scores_fill_school` / `cp_leaderboard_snapshots_fill_school` triggers (`private.cp_leaderboard_fill_school()`), so the scoring and snapshot functions are unchanged |
| `20261118100000_cp_final_round.sql` | Final round in the same CP competition: `cp_problems.round` and `cp_sessions.round` (`preliminary` / `final`; levels unique per round), `cp_finalists` (picked by an admin) with `cp_sessions.finalists_announced_at`, `cp_round_results` (archived standings) and `cp_start_final()`, which archives the preliminary, resets every score and moves the session to the final. Participants only see and submit to problems of the current round, and in the final only finalists. `cp_access()` also returns `round` and `is_finalist` (true only once announced). New last tie-break `cp_scores.last_solved_at` (time of the last Accepted; earlier ranks higher) |
| `20261118120000_cp_focus_warnings.sql` | `cp_focus_events.is_warning`, set by the `cp_focus_events_mark_warning` trigger when a stretch away closes: at least 5 s on another tab or app, or 30 s outside fullscreen, and not overlapping a stretch already counted. `admin_cp_focus_summary()` also returns `warnings` and `disqualified`. At 3 warnings an admin may disqualify the team after asking the LO; nothing is automatic |
| `20261118130000_cp_score_floor.sql` | `cp_apply_score` clamps a team's total at 0 (Kenneth, 18 Nov 2026): penalties still reduce what the team earns, but the total never shows a negative. `cp_problem_scores` keeps the real points per problem |
| `20261120100000_cp_partial_score.sql` | Partial credit (rapat 20 Nov 2026): a problem is worth `points × passed ÷ total`, the best submission counts (`cp_problem_scores.best_partial`), and `wrong_penalty` defaults to 0 (existing sessions set to 0). New `private.cp_partial_points`; `cp_submission_points` takes `passed` and `total`. A wrong attempt is any judged run that is not Accepted. Submissions of each session's current round are rescored |
| `20261119100000_payment_payer_name.sql` | `registrations.payer_name`: the name on the account the fee was sent from, entered with the payment proof so finance can match the bank statement. `create_registration()` takes `p_payer_name`; a leader changes it only with a new proof (`registrations_guard_payer_name`) |
| `20261120110000_rally_economy.sql` | Rally economy game, an extra game next to the Rally posts (rapat 20 Nov 2026; rules still a draft). Tables `rally_eco_settings`, `rally_eco_items`, `rally_eco_lands`, `rally_eco_assets`, `rally_eco_events`, `rally_eco_event_runs`, `rally_eco_inventory`, `rally_eco_holdings`, `rally_eco_ledger`; functions `rally_eco_start`, `rally_eco_trigger_event`, `rally_eco_finalize` (admin), `rally_eco_grant`, `rally_eco_buy_item`, `rally_eco_buy_land`, `rally_eco_trade_asset`, `rally_eco_shield_land`, `rally_eco_attack` (admin or LO), and reads `rally_eco_leaderboard`, `rally_eco_map`, `rally_eco_wealth`, `rally_eco_prices`. Dropped again by `20261226100000` |
| `20261126100000_team_device_lock.sql` | One device per team on the contest pages: `competitions.single_device`, `team_devices`, `team_device_events` and the `team_device_*` functions. See "One device per team" |
| `20261203100000_cp_keep_large_test_cases.sql` | Large test cases (3 Dec 2026). `admin_save_problem` accepts `keep_id` + `keep_input` / `keep_output` per test case: that value is copied from the saved row instead of the payload. The problem form never sends back a value over 20 000 characters (1 MB server action limit); a large value comes in as a `.txt` file the server reads from Cloudinary (`14th-nplc/cp-tests`, private, deleted after the save). Without the new keys the function behaves as before |
| `20261203110000_cp_problem_english.sql` | Bilingual problems (Kenneth, 2 Dec 2026): `cp_problems.title_en`, `statement_en`, `input_format_en`, `output_format_en`, `constraints_en` (default empty). A reader in English sees each translated field; an empty one falls back to the Indonesian text (`src/lib/cp/problem-text.ts`). `admin_save_problem` saves them, and an update that leaves a key out keeps the saved value |
| `20261210100000_cp_judge_claims.sql` | Judge0 rate limit per team (load test, 9 Dec 2026: 700 parallel requests). `cp_judge_claims` holds the last Run and Submit of each team; `cp_claim_judge` claims a slot atomically before any judging, so a team gets one Run per 5 s and one Submit per cooldown (at least 5 s) however many requests arrive at once. |
| `20261215080000_cp_constraint_validation.sql` | Optional input validator per problem (`validator_language`, `validator_code`, run on Judge0 against every test input before saving) and code constraints checked on Run and Submit: `max_code_bytes` and `forbidden_patterns` (plain substrings, a rough filter). `admin_save_problem` saves them. |
| `20261215082000_cp_per_language_limits.sql` | Per-language limits: `time_limits_ms` and `memory_limits_kb` hold `{cpp, java, python}`; `time_limit_ms` / `memory_limit_kb` stay equal to the C++ values. Problems without them keep Java 2x and Python 5x the time limit. The app never uses more than 8 s (`CP_MAX_TIME_LIMIT_MS`), whatever is stored. |
| `20261217100000_cp_submission_grace_after_end.sql` | The 2-minute grace after the end time now applies: `cp_submissions_check` also accepts an ended session when it ended because time ran out (`ended_at >= scheduled_end_at`). Before, the first timer to reach zero ended the session and code already being judged was refused. A contest ended early by the admin still refuses at once. |
| `20261217110000_cp_submission_cooldown_on_arrival.sql` | The submission cooldown counts from arrival only (`cp_claim_judge`). `cp_submissions_check` no longer refuses a row saved soon after the team's previous row: rows are saved after judging, so a slow queue made a valid submission fail as "Please wait" and lost its result. |
| `20261217120000_cp_keep_judged_submission_on_pause.sql` | `cp_submissions_check` also accepts the save while the session is paused, so code already in Judge0 when the admin pauses keeps its result. New Runs and Submits still need `live` (the server action checks it). |
| `20261218120000_cp_memory_limit_exceeded_verdict.sql` | Adds the verdict `memory_limit_exceeded` |
| `20261218140000_cp_judge_queue.sql` | Web-side judge queue. `cp_judge_queue` holds every Run and Submit that is waiting for or using Judge0; `cp_take_judge_slot` lets the oldest waiting request start once fewer than `JUDGE0_MAX_CONCURRENT` are judging, one per team. `cp_submissions_check` now takes the deadline from arrival: a submission saved with `created_at` before `scheduled_end_at` is kept, and saving stops 15 minutes after the end (was a 2-minute grace from saving). |
| `20261222100000_leaderboard_freeze_15_minutes_hidden.sql` | The participants' leaderboard (CP and Rally) closes 15 minutes before the end instead of 60. While frozen, participants can no longer read the snapshots: CP returns only their own team's row, Rally nothing |
| `20261222110000_cp_freeze_pause_and_restart.sql` | The automatic CP freeze no longer counts paused time, and a contest of 15 minutes or less closes again when it is started again |
| `20261222149400_cp_validator_admin_only.sql` | `cp_problems.validator_language` and `validator_code` can no longer be read through the API; the admin form gets them with the service role. A new column of `cp_problems` needs its own `grant select`. Checked by `supabase/tests/cp-admin-save.sql` |
| `20261222148500_competitions_visible_to_their_teams.sql` | A team keeps reading its own competition after an admin switches it off (`is_active = false`); before, its dashboard said it had no team. Checked by `supabase/tests/inactive-competition.sql` |
| `20261222148400_drop_assert_twibbon_proof.sql` | Drops `private.assert_twibbon_proof`, replaced by `private.assert_twibbon_post` on 8 Nov and no longer called |
| `20261222148600_cp_save_problem_keeps_results.sql` | `admin_save_problem` updates the test cases in place, so the results of earlier submissions stay, and refuses a form opened before another admin's save (`updated_at` in `p_problem`). Checked by `supabase/tests/cp-admin-save.sql` |
| `20261222148700_cp_admin_session_and_finalists.sql` | A contest can start before its scheduled time (drops the check `cp_sessions_schedule`). `cp_save_finalists` replaces the finalists in one step, only after the preliminary ended |
| `20261222148800_team_quota_lock_without_deadlock.sql` | `private.assert_team_quota` locks the competition with `for no key update`: accepting a team no longer deadlocks with a submission that freezes the leaderboard |
| `20261222148900_registration_date_and_history_note.sql` | `registrations.created_at` joins the fields a team leader cannot change. The history says "Payment proof submitted" only when a proof was sent. Checked by `supabase/tests/registration-guard.sql` |
| `20261222149000_rally_scores_updated_at.sql` | `rally_scores.updated_at`, so a leaderboard read after a lost connection never overwrites a newer score. Both score tables now store the real time of the update instead of the start of the transaction |
| `20261222149100_rally_retry_after_cancel.sql` | Repeating a Rally save whose result was cancelled in the meantime is refused instead of reported as saved. Checked by `supabase/tests/rally-retry-after-cancel.sql` |
| `20261222149300_cp_judge_slot_asked_again.sql` | `cp_take_judge_slot` answers 0 again to a request that already has its slot, so the server can ask again after a dropped connection. Checked by `supabase/tests/cp-submission-after-end.sql` |
| `20261222149200_access_checks_keep_plan.sql` | The six access checks in the leaderboard policies are plpgsql, so Postgres keeps their query plan. `private.is_cp_participant` also looks up the user's own teams instead of checking every accepted team. Same rules, about a tenth of the CPU |
| `20261222148300_rally_score_one_at_a_time.sql` | `private.rally_refresh_score` locks the team's leaderboard row first, so two LOs recording a result for one team at the same moment no longer leave its total too low. Adds up totals that were already wrong. Since `20261226140000` it locks the registration instead |
| `20261222148200_registration_members_one_at_a_time.sql` | `private.registration_members_prepare` locks the team before it counts the members, so two people can no longer both take the last seat |
| `20261222148100_cp_submissions_being_judged.sql` | `cp_submissions_being_judged(competition)` counts the submissions that still wait for or use Judge0 (server only); the final cannot start before it is 0. `private.cp_judge_request_is_dead` is the one rule for rows of crashed requests, also used by `cp_take_judge_slot`. Checked by `supabase/tests/cp-submission-after-end.sql` |
| `20261222148000_cp_submission_kept_after_early_end.sql` | A submission sent before an admin ends the contest early is kept, as when the time runs out: `cp_submissions_check` takes `ended_at` as the end when that is earlier than `scheduled_end_at`. Checked by `supabase/tests/cp-submission-after-end.sql` |
| `20261222147000_cp_refresh_score_accepted_only.sql` | `private.cp_refresh_score` writes a leaderboard row only for an accepted team, so a submission saved at the moment the team is rejected no longer puts it back on the leaderboard. Checked by `supabase/tests/cp-score-recalculate.sql` |
| `20261222146000_cp_start_final_waits_for_submissions.sql` | `private.cp_submissions_check_round` locks the session row until the submission is saved, so starting the final waits for a preliminary submission that is being saved: its points stay in the archived preliminary and no longer reach the final |
| `20261222145000_cp_score_no_double_count.sql` | The team's row is locked before a submission is scored (`private.cp_submissions_score`), so two submissions saved at the same moment no longer both add the full points. The rules for submitting again are checked by `supabase/tests/cp-resubmit.sql` |
| `20261222140000_rally_correct_disqualified.sql` | An admin can correct a Rally result of a disqualified team; new results stay refused. Checked by `supabase/tests/rally-correct-disqualified.sql` |
| `20261222130000_cp_score_recalculate.sql` | The leaderboard row is always added up from `cp_problem_scores` (`private.cp_refresh_score`): after a submission, after a problem is deleted (trigger `cp_problem_scores_refresh_deleted`), and when a team is accepted again. Checked by `supabase/tests/cp-score-recalculate.sql` |
| `20261222120000_cp_focus_close_with_contest.sql` | A stretch away from the contest page ends when the contest is paused or ends (trigger `cp_sessions_close_focus_events`), so a pause is no longer counted as time away; a row dated back over a pause starts at the last change of the session. Rows left open by earlier runs are closed with length 0. Checked by `supabase/tests/cp-focus-close.sql` |
| `20261222160000_cp_warnings_per_round.sql` | `cp_team_warnings()`: a team's warnings count from the start of the current run, so the final starts at 0. Used by `admin_cp_focus_summary()` and the site. Checked by `supabase/tests/cp-warnings-per-round.sql` |
| `20261225100000_cp_rank_solved_and_tests_before_runtime.sql` | With equal points, more solved problems rank first, then more tests passed, then runtime. Adds `tests_passed` to `cp_scores` and `cp_leaderboard_snapshots`; `cp_start_final` archives the preliminary in the same order. Run it before deploying the code that reads the column. Checked by `supabase/tests/cp-tie-break.sql` |
| `20261226100000_nusantara_war.sql` | Nusantara War: Economic Conquest, the economy game of Rally Games (rules v3, 17 Dec 2026). Drops the unused `rally_eco_*` draft of `20261120110000`. Tables `nw_*`, columns `rally_posts.nw_win_reward`, `nw_lose_reward`, `nw_drop_chance`, `nw_explanation`, and the `nw_*` functions. See "Nusantara War" |
| `20261226110000_nw_announcements_in_game_order.sql` | `nw_monitor`: announcements in the order of the game, without events that failed; the time of the next price change |
| `20261226120000_nw_events_fail_repeat_late.sql` | Nusantara War events: "all teams" leaves out disqualified teams, a cut that one team cannot pay names that team, a scheduled event sent twice is stored once (`p_key`), a minute already played is refused; a price is never Rp0 |
| `20261226130000_nw_posts_and_booth_signals.sql` | A post that is switched off can still save or release the team at it, booth screens hear that a booth opened or closed, a pause doesn't count for the slot time out, `rally_posts` is read only by its own LOs and admins |
| `20261226140000_nw_admin_signal_and_team_guard.sql` | The `admin` signal in `nw_live`; a team in a started game cannot be rejected or deleted, and a team rejected before the start leaves the game (`private.nw_keep_team`); a replaced QR reaches the team's phone; `rally_refresh_score` locks the registration; a repeated `rally_record_result` with another outcome is refused |
| `20261226150000_nw_confirmed_prices_and_signals.sql` | Region and item deals take the price the booth showed and are refused at another one (`price_changed`); the big screens hear about every change while no round runs, and about a disqualification; the ticker releases slots nobody saved; open booths hear about changed settings; `nw_my_team` returns `disqualified` |
| `20261226160000_nw_shorter_game_keeps_investments.sql` | `nw_save_settings` refuses to end the game at a round already converted while teams still hold investments (`investments_not_converted`), because only the last round always pays them out |
| `20261226170000_nw_item_names_unique.sql` | Item names are unique (case and outer spaces ignored), so a new item sent again after a lost answer is refused instead of made twice |
| `20261227100000_cp_results_after_contest.sql` | Participants read the preliminary's final standings again once the finalists are announced (`private.cp_participant_leaderboard`), and `cp_problem_names` gives them the problem names of a finished round. Checked by `supabase/tests/cp-results-after-contest.sql` |

Where migrations are applied, and how each database keeps track:

| Database | How migrations run | History |
|---|---|---|
| DEV (supabase.com) | `pnpm sb db push --linked` | `supabase_migrations.schema_migrations` |
| Production (self-hosted, `supabase-db` container on the VPS) | **By hand with psql**, one file at a time in file-name order, each in its own transaction | **None**: production has no `supabase_migrations` schema. To see whether a migration is applied, check for the objects it creates (a column, function or policy). |

Production gets the same `supabase/seed.sql` (see `docs/deploy.md`). To apply a new migration there, take a backup first, then:

```bash
docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 --single-transaction < supabase/migrations/<file>.sql
docker exec supabase-db psql -U postgres -d postgres -c "notify pgrst, 'reload schema';"
```

The `notify` makes the API (PostgREST) see new columns and functions straight away.

After a schema change, regenerate the TypeScript types in `src/types/database.ts` (both Supabase clients use them):

```bash
pnpm db:types
```

To make yourself an admin, sign in once and then run:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

## Tables

### Accounts and registration

| Table | What it holds |
|---|---|
| `profiles` | One row per account, created automatically on sign-up. `role` is `participant`, `admin` or `lo`. Users can edit their name and avatar but not their role or email. |
| `competitions` | Each competition: `type` (`competitive_programming` or `logic`), `sort_order` (display order, lowest first), `description` and `description_en` (English, optional; the `/en` pages fall back to `description`), team size (`min_members` to `max_members`, leader included; a fixed size such as Logic Rally Games 3 to 3 sets both to the same number; joining is refused at `max_members`, and accepting a team is refused below `min_members`), `max_teams` (team quota, null = no limit), `wa_group_url` (participants' WhatsApp group invite, `https://chat.whatsapp.com/…`; not readable through the API, see below), `fee` in rupiah, `twibbon_url` (optional), `payment_method` (`qris` or `bank_transfer`) with `qris_public_id` (Cloudinary) or `bank_account_number` and `bank_account_holder`, registration window, `is_active`, `single_device` (one device per team on the contest pages, default true; see [One device per team](#one-device-per-team)). |
| `registrations` | One team in one competition: `team_name`, `school`, `line_id` (the contact person's LINE ID; no longer asked for since 2026-11-08, so only some teams from before then have one; fixed for participants; `school` is required for new teams), `leader_id`, `referral_code` (unique 8-character code members join with), `status`, payment proof (Cloudinary `public_id` + format), `payer_name` (the name on the account the fee was sent from), `rejection_reason`, reviewer. Team names are unique per competition (case-insensitive) and can't be changed by participants. `disqualified_at` / `disqualification_reason` / `disqualified_by`: set by an admin when the team broke the rules (separate from `status`, which stays `accepted`); the team then cannot submit CP solutions or receive Rally results and is hidden from the participants' leaderboards. Lifting it clears all three; no result is deleted. |
| `registration_members` | Everyone on the team, leader included (`is_leader`). Every member is an account (`user_id`). Name, email (taken from the account), phone (WhatsApp, required for every member since 2026-11-08; older members may have none), 10-digit NISN, twibbon post proof: `twibbon_post_url`, the link to the Instagram post (since 2026-11-08), or for older members an uploaded screenshot (Cloudinary `public_id` + format); required on join and register once the competition has a `twibbon_url`. A person (account, NISN or email) can be on only one team across all competitions, enforced by unique indexes. |
| `registration_events` | The timeline on the participant dashboard. Written automatically on every status change; the rejection reason is stored as the event's `note`. |

### Rally Games

| Table | What it holds |
|---|---|
| `rally_posts` | One post of the competition of type `logic` (Category 2): `name`, `kind` (`physical` or `digital`, recorded the same way), `location`, `points_win`, `points_lose`, `points_draw` (placeholders 100, 25 and 50 until the Divisi Event sets them), `allow_draw`, `is_active`. Names are unique per competition. |
| `rally_post_assignments` | Which LO runs which post. A trigger accepts only accounts with the role `lo`. |
| `rally_results` | One team's result at one post: `outcome` (`win`, `lose`, `draw`), `points` copied from the post when recorded, who recorded it and, after an admin correction, who corrected it (`corrected_by`, `corrected_at`; the original `recorded_by` and `recorded_at` stay). Never deleted: undo and admin changes fill `voided_at`. For now one active result per team per post (`rally_results_one_active`); replays would change this index. |
| `rally_sessions` | One per Rally competition: `status` (`not_open`, `open`, `closed`), `leaderboard_frozen_at`, `scheduled_end_at` (when the Rally ends, set by an admin; only used for the freeze at the end), `leaderboard_frozen_auto` and `leaderboard_released_at` (see "Leaderboard freeze at the end"). LOs can look up, record and undo only while `open`; admins can correct at any time. |
| `rally_scores` | One row per accepted team with `total_points`, `posts_finished`, `last_result_at` and `updated_at`, kept up to date by triggers from active results only. The order is defined in `src/lib/rally/ranking.ts`. |
| `nw_*` | Nusantara War, the Rally economy game (see "Nusantara War"). |
| `rally_leaderboard_snapshots` | Copy of `rally_scores` taken when an admin freezes the leaderboard. Admins only: participants see no standings while frozen. |
| `rally_result_log` | Append-only audit log: action, who, when, team, post, old and new outcome and points, reason. Admins read it; nobody can change it. |

`registrations.rally_qr_token` is what the team's QR holds, separate from the referral code so an admin can replace it. Teams, posts and LOs with history cannot be deleted.

All changes to results go through these functions, and direct writes are refused:

| Function | Who | What |
|---|---|---|
| `rally_lookup_team(post, code)` | LO of the post | Finds a team by QR or team code. Refuses unaccepted teams and teams of other competitions. Returns the team name, school and any existing result, never NISN, phone or email. |
| `rally_record_result(post, team, outcome, request id)` | LO of the post | Saves the result with points from the post. Repeating a request id returns the saved result; with another outcome it is refused. |
| `rally_recent_results(post)` | LO of the post | The latest 10 active results, with team names only. |
| `rally_undo_result(result)` | The LO who recorded it | Within `private.rally_undo_window()`, 5 minutes for now. |
| `rally_admin_correct_result`, `rally_admin_delete_result` | Admin | Reason required. |

`profiles.role` also has the value `lo`. Admins create these accounts with the service role. A trigger stops LO accounts joining a team, and `src/proxy.ts` keeps them out of the participant and admin pages. Routes and replays are not built yet: see `docs/rally-games-plan.md`.

### Homepage content

| Table | What it holds |
|---|---|
| `site_content` | One row: the About NPLC title and body in Indonesian and English. Empty fields fall back to the built-in copy. Anyone can read it; admins edit it on `/admin/content`. |
| `timeline_events` | The homepage timeline: `starts_on`, optional `ends_on`, title and description in both languages, sorted by start date. `competition_type`: the competition an event is for (null = every competition); the dashboard shows each accepted team the next event for its competition. Anyone can read; admins add, edit and delete. |

### Notifications

| Table | What it holds |
|---|---|
| `push_subscriptions` | One row per browser/device that turned on web push: `user_id`, the push service `endpoint` (unique), its `p256dh`/`auth` keys and the `locale` notifications are written in. The server writes and reads it with the service role (`src/lib/push/`); users can only see and delete their own rows. Rows the push service reports as gone (404/410) are deleted on the next send. |

### Competitive programming

| Table | What it holds |
|---|---|
| `cp_sessions` | One per CP competition. `status` is `scheduled`, `live`, `paused` or `ended`. The admin's start/pause/resume/end buttons update it; `started_at`/`ended_at`/`paused_at` are filled automatically. Only a live contest can be paused. While paused, problems are hidden and new submissions are refused (both require `live`; code already being judged is still saved) and participants wait in the waiting room. On resume the pause length is added to `paused_seconds` and `scheduled_end_at` moves back by it. `submission_cooldown_seconds` limits how often a team can submit, counted from arrival by `cp_claim_judge` (default 15; it keeps Judge0's queue short, since one submission costs one job per test case). `wrong_penalty` (default 0 since 20 Nov 2026) is taken off for every submission that is not Accepted; `penalize_compile_error` (default true) decides whether compile errors count. Both apply to submissions from the moment they change. `duration_seconds` (required before starting) sets the length: on start `scheduled_end_at` becomes `started_at + duration_seconds + paused_seconds` (the `cp_sessions_set_end` trigger, which also follows duration changes while running). After the end (`scheduled_end_at`, or `ended_at` when an admin ends the contest earlier) no submission is accepted: the server action checks strictly on arrival, and the database keeps a submission whose `created_at` (its arrival at the server) is before the end, as long as it is saved within 15 minutes of it, and the contest timer calls `cp_finish_if_time_up()` at zero to set `status = 'ended'`. |
| `cp_problems` | The levels: `round` (`preliminary` or `final`) and `level` number (unique per round), `difficulty` (`easy`, `medium`, `hard`; default `easy`), title, markdown statement, input/output format, `constraints`, the optional English versions (`title_en`, `statement_en`, …), `time_limit_ms` (the C++ limit) and `memory_limit_kb`, `time_limits_ms` and `memory_limits_kb` (one limit per language, set by hand in the form, 100 to 8000 ms and 16384 to 512000 KB; when empty, Java runs with 2x and Python with 5x the C++ time, `src/lib/cp/time-limit.ts`), `points`, `max_code_bytes` and `forbidden_patterns` (code limits checked on Run and Submit), `validator_language` and `validator_code` (input check for admins, not readable through the API), `is_published`. A problem has at most 10 test cases (`CP_MAX_TEST_CASES`) and can only be published once it has one. |
| `cp_test_cases` | One or more per problem, in order. `is_sample` cases are shown to participants; the rest stay hidden. |
| `cp_submissions` | Every judged submission: language, code, overall verdict, tests passed out of total, slowest time, highest memory, compiler output, `score` (what it did to the team total: +points, 0 or −penalty, set by the database) and `already_solved` (Accepted on a problem the team had already solved: "Yes – Solved"). |
| `cp_submission_results` | The result of each test case in a submission. Never stores the expected output of hidden tests. |
| `cp_problem_scores` | A team's result on each problem: net `points` (best partial score, minus any penalties), `best_partial`, `wrong_attempts`, `solved` and `solved_at`, and the best accepted run (`best_submission_id`, `best_time_ms`, `best_memory_kb`). |
| `cp_scores` | The leaderboard: one row per accepted CP team (in the final, only finalists), with its `school`, total points (never below 0), problems solved, `tests_passed` (the most tests passed in one submission, added up over the problems), `total_runtime_ms` / `total_memory_kb` / `last_solved_at`; tie-breaks in that order, and `problems`, the result per problem shown as the leaderboard's problem columns (emptied when the final starts). |
| `cp_finalists` | The teams an admin picked for the final. Teams read their own row only after `cp_sessions.finalists_announced_at` is set. |
| `cp_round_results` | Standings of a finished round, archived by `cp_start_final()` with their rank. Teams read their own row. |
| `cp_leaderboard_snapshots` | Copy of `cp_scores` taken when the leaderboard is frozen (`cp_sessions.leaderboard_frozen_at` set, by an admin or by the automatic cut-off), deleted on unfreeze. While frozen, participants can read only their own team's row. |
| `team_devices` | One row per team that opened a contest page once the contest had started: the device (browser) holding it (`device_id`, `user_id`, `label` such as "Chrome · Windows", `claimed_at`, `seen_at`), a request from another device waiting for an answer (`pending_*`), and the last request that was rejected or expired (`answered_*`, `answer`). Written only by the `team_device_*` functions. |
| `team_device_events` | Log of every change: `claimed`, `took_over_offline`, `requested`, `approved`, `rejected`, `expired`, `admin_reset`, with who acted and the device it is about. |
| `cp_judge_claims` | The last Run and the last Submit of each team (`kind`, `claimed_at`), claimed through `cp_claim_judge` before Judge0 is called. Written only by the server. |
| `cp_judge_queue` | Runs and Submits waiting for or using Judge0 (`kind`, `arrived_at`, `started_at`, `lease_until`; `registration_id` is null for an admin preview Run). A row exists only while its server action waits or judges. `cp_take_judge_slot(id, max, lease)` starts the oldest waiting row once fewer than `max` are judging and its team has nothing judging, else returns its place in line. A waiting row not checked for 30 s and a judging row past its lease are deleted, so a crashed request frees its place. Written only by the server. |
| `cp_focus_events` | One row each time a participant left the contest page while the contest was live: `kind` (`tab_hidden` another tab or minimised, `window_blur` another app or window, `fullscreen_exit` not in fullscreen), `left_at`, `returned_at` (null while away), `duration_ms` (generated), the problem open at the time, and `returned_by_reload` when the page closed while away and was loaded again. Written by the server for the participant's own live team (at most 30 per minute per person). `is_warning` marks the stretches that count as a warning (see the migration); disqualification stays an admin decision. Pausing or ending the contest closes the open rows at that moment (at the end time at the latest). |

### Views and functions

| Name | Used by |
|---|---|
| `registration_overview` (view) | Admin registrations table: one row per team with competition name, referral code, leader details and member count. Search and filter on it. |
| `competition_stats` (view) | Admin dashboard counts per competition: `accepted_teams`, `accepted_people`, `under_review_teams`, `total_teams`. Add the rows together for the overall total. |
| `create_registration(competition_id, team_name, school, line_id, leader_name, leader_phone, leader_nisn, payment_proof_public_id, payment_proof_format, payer_name, twibbon_post_url)` | Registration form. Creates the team already paid (status `under_review`) with the leader's member row and the referral code. `line_id` may be null; the old `twibbon_proof_*` arguments are optional and no longer sent. Refused with "The team quota for this competition is full" once `max_teams` is reached; the competition row is locked first, so two registrations at once cannot both take the last place. The server action first checks the proof exists in Cloudinary. |
| `competition_team_counts()` | Home and register pages, Admin competitions. Teams that are not rejected, per competition (active ones; admins get all). Only numbers. |
| `my_wa_group()` | Dashboard. The WhatsApp group (competition name and link) of the caller's team, **only once the team is accepted** and only if the competition has a link. The one place that decides who sees the link. |
| `admin_competition_wa_group_url(competition_id)` | Admin competition form. The current link; admins only. |
| `preview_team(referral_code)` | Join page. Shows team name, competition, leader, member count, `twibbon_url` and whether it can still be joined, before the user confirms. |
| `join_team(referral_code, full_name, nisn, phone, twibbon_post_url)` | Join page. Adds the signed-in user to the team. |
| `cp_access()` | `src/proxy.ts`. Returns the caller's accepted CP teams, each contest's status and round, and whether the team is a finalist (true only once announced). |
| `cp_problem_names(competition_id)` | `/cp/result/leaderboard` and `/cp/result/submissions`. Id, round, level and title of the published problems of a finished round, for accepted CP teams (the final's only for finalists, after it ended). Nothing else of the problem: `cp_problems` itself is readable only while live. |
| `cp_finish_if_time_up(competition_id)` | Contest timer at zero. Ends a live contest whose end time has passed; does nothing otherwise, so any signed-in user may call it. |
| `team_device_sync(competition_id, device_id, label, request?)` | Every contest page, on load and as a heartbeat. Claims the team for this device, keeps it, or reports who holds it; `request = true` asks the active device to hand over. |
| `team_device_answer(competition_id, device_id, approve)` | The active device's answer to a request. |
| `team_device_allows(competition_id, device_id)` | Run/Submit server actions: false when another device holds the caller's team. |
| `admin_team_device_reset(registration_id)` | Admin → CP → Activity. Frees a team so its next device gets in without asking. |
| `admin_save_problem(problem, test_cases)` | Admin problem form. Saves a problem and its test cases in one step; refuses a form that was opened before another admin's save. |
| `cp_save_finalists(competition, registrations)` | Admin finalist picker. Replaces the finalists, only while the preliminary has ended and the final has not started. |
| `cp_start_final(competition)` | Admin final round card. Archives the preliminary standings, resets every score and moves the session to the final. The server action refuses it while `cp_submissions_being_judged` is above 0. |
| `admin_cp_focus_summary(competition, kind, min_ms)` | Admin → CP → Activity. Per team: how often and how long members left the contest page, with the warnings. |
| `cp_leaderboard_freeze_check(competition)`, `rally_leaderboard_freeze_check(competition)` | Leaderboard pages on load. Freeze the standings when the cut-off has passed. |
| `cp_claim_judge(registration, kind, seconds)` | Run/Submit server actions, service role only. Claims the team's Run or Submit for the cooldown; false when it is too soon. |
| `cp_take_judge_slot(id, max, lease)` | Judge queue, service role only. 0 when the request may start, otherwise its place in line. |
| `cp_submissions_being_judged(competition)` | Admin final round, service role only. Submissions still waiting for or using Judge0. |

## Registration flow

```
leader fills team details + uploads the payment proof (QRIS or BCA transfer)
       │  (registering = paying: the team only exists once the proof is sent)
       ▼
under_review ──(admin)──▶ accepted
       ▲           │
       │           └──▶ rejected (reason required) ──(leader uploads a new proof)──┘
       │
members join with the referral code at any point while the competition's registration window is open
```

- Each person gives the link to their twibbon post on Instagram when registering or joining (`https://www.instagram.com/p|reel|reels/...`). It is required only once the competition has a `twibbon_url`. Before 2026-11-08 a screenshot was uploaded instead (`14th-nplc/twibbon-proofs/<user id>/`); those stay. Members who joined before the link was set keep an empty proof, and admins see that in the registration detail.
- Paying is part of registering: the register form takes the team details and the payment proof together. The proof is uploaded to Cloudinary first (`14th-nplc/payment-proofs/new/<user id>/`), then `create_registration()` creates the team as `under_review` with the referral code.
- Members join with the code while the competition's registration window is open, whatever the status, also after the team is accepted. Only admins remove members (since 2026-11-10); leaders can't remove members and members can't leave, so changes go through the competition's contact person. Nobody, admins included, can remove the leader row.
- Participants can't change the team name, competition or referral code. Admins can fix the name.
- The minimum team size is checked when an admin accepts: accepting a team with too few members is refused. The maximum is enforced on every join.
- After a rejection the leader uploads a new proof, which sends the team back to `under_review`.
- Only admins can accept or reject. Rejecting requires a reason, and the reviewer and time are recorded.
- `pending_payment` is no longer used by the app; it remains for teams an admin creates by hand.

## Who can see what (Row Level Security)

| Data | Participants | Admins |
|---|---|---|
| Active competitions | Everyone, including logged-out visitors, every column except `wa_group_url`; an inactive one only its own teams | All columns except `wa_group_url` (read it with `admin_competition_wa_group_url`) |
| Competition WhatsApp group link | Members of an accepted team of that competition, through `my_wa_group()` | Through `admin_competition_wa_group_url()`; edited in the competition form |
| Registrations, members, timeline | Only their own team. They cannot delete their team or remove members, and members cannot leave | All, full edit, including deleting teams and changing members of accepted teams |
| CP session status | Members of accepted CP teams | All, start/end |
| CP problems | Members of accepted CP teams, **only while the contest is live**; afterwards only the names, through `cp_problem_names()` | All |
| CP test cases | Sample cases only, only while live | All |
| Submissions and results | Their own team's | All |
| Leaderboard (`cp_scores`) | Members of accepted CP teams, **only while the contest hasn't ended and the leaderboard isn't frozen**, and again once the finalists of the preliminary are announced, until the final is prepared | All, always live |
| Frozen leaderboard (`cp_leaderboard_snapshots`) | Own team's row only, while frozen and the contest hasn't ended | All |
| Team devices (`team_devices`, `team_device_events`) | Nobody reads them; the `team_device_*` functions return what a device needs | All, through Admin → CP → Activity |
| Judge claims (`cp_judge_claims`) | Nobody; only the server (service role) | Nobody |
| Judge queue (`cp_judge_queue`) | Nobody; only the server (service role) | Nobody |
| Leaving the contest page (`cp_focus_events`) | Nobody reads it; rows are added through server actions for the user's own live team | All, through Admin → CP → Activity |

`competitions` is read through column privileges (since `20261109120000`): `anon` and `authenticated` may select every column except `wa_group_url`. A new column on `competitions` needs its own `grant select (…)`, and `select *` on it fails from the browser and the server client; list the columns. `cp_problems` works the same way (since `20261222149400`): every column except `validator_language` and `validator_code`.

Submissions can't be written from the browser at all. The server judges the code with Judge0 and records the result using the service role. The database also rejects submissions when the contest isn't live or the team isn't accepted. The server enforces the cooldown on arrival, through `cp_claim_judge`.

## Accounts

Every team member signs in before creating or joining a team, so each member row belongs to a real account and the email comes from that account. Participants can only create teams through `create_registration()` and join through `join_team()`; direct inserts are blocked.

"Confirm email" is off, so an account is active right after sign-up. The site sends two kinds of email: the password reset link (Supabase Auth, README step 4) and the review result when an admin accepts or rejects a team (see "Email" below).

## Scoring

The rules are those of the Programming guidebook (sections 06, 08 and 11). The database scores each submission in the `cp_submissions_score` trigger, so the server action only sends the verdict and the run's time and memory.

| Submission | Score | Guidebook response |
|---|---|---|
| Any judged run | + the gain over the team's best partial score on that problem: `points × passed ÷ total` (100 × 3/4 = 75), never negative | – |
| First Accepted on a problem (every test case passed) | the rest up to the problem's `points` | Yes – Accepted |
| Accepted on a problem already solved | 0; a faster run (or as fast with less memory) replaces the problem's runtime and memory | Yes – Solved |
| Wrong Answer, Runtime Error, Time Limit Exceeded, Memory Limit Exceeded | the gain, minus `wrong_penalty` (default 0) | No – … |
| Compile Error | 0, minus `wrong_penalty` while `penalize_compile_error` | No – Compile Error |
| `internal_error`, `exec_format_error` (the judge failed) | 0 | not a response |

- Partial credit (decided 20 Nov 2026): the best submission per problem counts, so a worse run never lowers a score. There is no runtime or memory factor.
- With `wrong_penalty` above 0, every judged run that is not Accepted costs it, also after a problem is solved. A team total never goes below zero.
- A problem's runtime is the slowest test of its best accepted run, its memory that run's highest memory. The team totals are the sums over solved problems; partly solved problems add no runtime.
- Leaderboard order (Event CP, 25 Dec 2026): `total_points` descending, then `solved` descending, then `tests_passed` descending, then `total_runtime_ms` ascending, then `total_memory_kb` ascending, then `last_solved_at` ascending (then team name, so the order is stable). `solved` and `tests_passed` come before runtime because runtime counts accepted runs only: partial points alone have runtime 0.
- Changing `wrong_penalty` or `penalize_compile_error` does not rescore earlier submissions.

## One device per team

Kenneth (26 Nov 2026): only one device of a team may use the contest website; Rally Games uses the same rule (20 Nov meeting notes B1a). Built for the CP pages, and since January 2027 also the Nusantara War team pages.

- A device is one browser, identified by a random id in the httpOnly `nplc_device` cookie, so tabs of one browser count as one device whoever is signed in. Clearing site data or a private window is a new device.
- The rule starts with the contest. While the session is `scheduled` every device may open the waiting room and none checks in (`ContestAccessGate`), so looking at the countdown never holds the team. In Nusantara War it starts as soon as the teams are loaded into the game (`NwDeviceGate`).
- In Nusantara War a phone whose screen is off for 90 s counts as offline too, so a teammate who opens the page then gets in without asking. The participant pages only read, so nothing is refused on the server there.
- The first device of a team to open a contest page after the start holds the team. Another device sees a lock screen and can ask; the active device gets a dialog and approves or rejects. On approval the old device is locked out. One request at a time.
- A request not answered within 60 s expires. A holder silent for 90 s (its heartbeat is every 10 s, and immediately when the tab becomes visible) is offline, and the next device takes over without asking.
- Run and Submit check `team_device_allows` on the server; the lock screen alone is not the enforcement. The page content is still part of the server response, so this is a barrier and a log, not a guarantee: supervision on Zoom still applies.
- The leave-the-page monitor runs only on the active device, so a locked device never adds warnings to its team.
- Admin → CP → Activity, and Admin → Rally → Nusantara War for the Rally, show each team's device with Online/Offline, a Reset per team, the last 20 events and the `single_device` switch (off lets every device in, as before the rule).

## Leaderboard freeze at the end

Participants stop seeing the standings `private.leaderboard_freeze_minutes()` minutes (15) before the end of the CP contest (`cp_sessions.scheduled_end_at`) and of the Rally Games (`rally_sessions.scheduled_end_at`). Admins always see live scores.

- There is no scheduler. The first score change after the cut-off freezes the leaderboard **before** it is applied (`cp_scores_auto_freeze` / `rally_scores_auto_freeze`), and every leaderboard page calls `cp_leaderboard_freeze_check()` / `rally_leaderboard_freeze_check()` when it loads. Either way the snapshot holds the standings exactly as they were at the cut-off.
- The freeze is the normal one (`leaderboard_frozen_at` = the cut-off, snapshot table, RLS, participant realtime off), with `leaderboard_frozen_auto = true` so participants read "closed for the last 15 minutes".
- While frozen (automatic or by an admin), participants see a blurred placeholder with made-up rows (`BlurredLeaderboard`). The server sends no standings, and RLS returns none to a participant who queries Supabase directly.
- An open page reloads itself at the cut-off (`use-refresh-at`).
- An admin can unfreeze as usual. Unfreezing after the cut-off sets `leaderboard_released_at`, so it is not frozen again until a new run (a new start of the CP contest, opening the Rally again, or a new Rally end time). Resetting the CP contest, or starting it again after it ended, also clears the freeze of the previous run.
- Applies while the CP contest is `live`/`paused` and while the Rally session is `open`. While paused, the contest's clock stands still for the cut-off; resuming moves `scheduled_end_at`, and the cut-off with it.
- **Test:** `supabase/tests/leaderboard-freeze.sql` checks these rules for CP in a transaction that is rolled back (see the file header).

## Nusantara War

The economy game of Rally Games, ported from Event's Laravel mockup (rules v3, 17 Dec 2026). The plan, what is built and what still waits for the lecturers is in [nusantara-war-plan.md](nusantara-war-plan.md).

- **One game** (`nw_game`, row 1) for the Rally competition. `settings` (jsonb) holds every number the rules mark *belum final*; admins change them without a code change. Rounds (`nw_rounds`) follow `round_count` and `round_duration_min` until they start; each has its own length and region value multiplier.
- **Teams** (`nw_teams`): added by `nw_setup_teams` from the accepted, not disqualified teams, with codes `T01`, `T02`, ... in registration order, full HP and the starting money. A team disqualified later is refused at posts and booths (also when a booth still has it open), cannot be attacked, is skipped by events for all or random teams, and leaves the leaderboard. The QR is the Rally QR (`nplc-rally:<rally_qr_token>`); booths and posts also take the code typed by hand.
- **One action at a time.** Every action is a function that locks `nw_game` first, so actions run in the order they reach the server and read the latest state. An action called again with the same key (`p_key`) returns its first answer (`nw_actions.key`) instead of running twice. The same key from another account or with other content is refused (`already_sent`).
- **The clock** (`private.nw_elapsed`) counts game seconds without paused time. Before every action, at most once a second when a page loads (`private.nw_settle_if_due`), and every 5 seconds while a round runs (pg_cron job `nusantara-war`, `private.nw_tick`, switched on and off by `private.nw_ticker`), `private.nw_settle` catches up price ticks, scheduled events and passive income in time order, then flips the round to `time_up`. A request that reached the server before time up is still judged at its own moment. Conversion is pressed by hand (`nw_convert_round`).
- **Money, items, units** change only through `private.nw_ledger`, which refuses to go below zero and writes `nw_ledger` (with the round, game second, actor and action). `nw_notifications` holds what the team's phone shows, as a kind and data the app turns into text.
- **Secrets stay in the database.** Admins read the `nw_*` tables directly (RLS: admin only); master data (`nw_items`, `nw_assets`, `nw_news`) is edited by admins. Everyone else goes through functions: `nw_my_team` (the participant's own team, including HP and shield), `nw_booth_catalog` and `nw_booth_team` (booths: HP and shield only at the Defense booth), `nw_pos_state` (posts), `nw_monitor` (Tech Space screens: ranking, prices, region owners, never HP or shield).
- **Who does what:** admins run the rounds, settings, events, corrections and item adjustments. Posts are run by the LO assigned to the post (or an admin): `nw_pos_claim`, `nw_pos_release`, `nw_pos_save`, `nw_pos_request_correction`. Booths are run by any LO or admin. Participants only read.
- **Live screens** (`nw_live`, in the `supabase_realtime` publication): one row per signal, with only a version number, so a payload never carries game data. `game` changes when a round changes state, a booth opens or closes, or the settings change, `monitor` when the ticker runs, on every action while no round runs, when an admin opens or closes the ranking, or when a team is disqualified, `admin` when a correction request, an event, the settings, a round's length or the team list changes, and `<registration_id>` when something happens to that team. RLS: `game` and `monitor` are readable by every signed-in user, `admin` by admins, a team's row by that team and admins. A screen that gets a signal loads its data again through the functions below, spread over a few seconds on phones. Nothing polls.
- **Ranking closed before the end:** `nw_game.leaderboard_mode` is `auto`, `open` or `closed` (`nw_set_leaderboard`). `auto` closes it from the last `freeze_min` minutes (default 15, 0 = never) of the last round until an admin opens it. While it is closed `nw_monitor` leaves the ranking out, so it cannot be read from the response.
- **Announcements on the big screens** (`ticker` in `nw_monitor`) are the last 10 that happened, newest first, in game order and not in the order they were created. An event run between rounds counts as after the round before it.
- **Prices** (`nw_price_ticks`): every `price_tick_sec`, `price × (1 + event drift + pull back to base + random ±sigma)`, kept between `price_min_pct` and `price_max_pct` of the base. Booths trade at the live price of the last `trade_price_interval_sec` boundary, rounded to Rp100 (`private.nw_trade_price`). A region, item or investment deal at a price the booth did not show is refused (`price_changed`).
- **Every `update` and `delete` needs a `where`**, also inside a function (`where true` for all rows). The API's login role loads `safeupdate`, which refuses them otherwise, although the same function works in psql. The SQL test checks this.
- **Errors** are raised as `nw:<code>` with a JSON detail; the app shows `nw.errors.<code>`.
- **Test:** `supabase/tests/nusantara-war.sql` plays a round on a local database and checks the rules (see the file header). Never run it on DEV or production.

## Realtime

Realtime is used only during the contests (CP and Rally), because Supabase, Judge0 and the site share one 2-core server. These tables are in the `supabase_realtime` publication:

| Table | Purpose |
|---|---|
| `cp_sessions` | Waiting room moves into the contest when the admin presses start or resume; the contest page goes back to the waiting room when it is paused, and locks when it ends |
| `cp_scores` | Live leaderboard |
| `rally_sessions` | LO screen follows the session; leaderboards refresh on freeze and unfreeze |
| `rally_scores` | Live Rally leaderboard |
| `nw_live` | Nusantara War signals, see "Live screens" above |

Realtime respects the policies above, so each user only receives changes they're allowed to read.

Registration pages have no realtime: the participant dashboard and the admin registrations list refresh when the tab becomes visible again (at most every 30 seconds, `use-refresh-on-focus`) and have a "Muat ulang" button.

## Web push notifications

Sent from Server Actions with `after()`, so the user never waits for them (`src/lib/push/notify.ts`):

| Event | Who gets it |
|---|---|
| Admin accepts or rejects a team | Every member of that team |
| New team registered, or a proof re-sent after a rejection | Every admin |
| Someone joins with the team code | The team leader |

Contest start, pause and end are not pushed (decided 1 Dec 2026): participants are on the contest page, which updates through Realtime. Each device gets the text in the language it subscribed with. Needs `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`; without them nothing is sent and the switch on `/profile` is hidden. Participants turn it on from the Profile switch or the dashboard prompt (`PARTICIPANT_PUSH_ENABLED` in `src/lib/push/config.ts`), which shows only while a team awaits review and never in an iPhone Safari tab, where push needs the site on the Home Screen first.

**Email.** When an admin accepts or rejects a team, every member also gets one email (Indonesian, then English) that points to the dashboard, sent from the app with `SMTP_*` (the same Gmail account Supabase Auth uses). Saving "accepted" again sends nothing; saving a rejection always does. Without `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` nothing is sent.

## Files (Cloudinary)

Only Cloudinary `public_id`s are stored in the database:

- `competitions.qris_public_id`: public image in the `14th-nplc/qris` folder.
- `registration_members.twibbon_proof_public_id` (older members only; no new uploads since 2026-11-08): `authenticated` delivery type in `14th-nplc/twibbon-proofs`. Only admins can view these, through signed links on the registration detail page.
- `registrations.payment_proof_public_id`: `authenticated` delivery type in `14th-nplc/payment-proofs`. Viewing one needs a signed link from a server action that checks the viewer is an admin or on that team.
