# CLAUDE.md

Competition registration website. Next.js 16 (App Router, Cache Components) + Supabase (self-hosted: Postgres, Auth, Realtime) + shadcn/ui + GSAP + Zod.

## AI Assistant Guidelines
- Claude is **not a contributor or co-author** on this project. Do not add Claude to git commits, PR descriptions, or GitHub contributor lists. The user is the sole author.
- Claude provides coding assistance, debugging, and implementation guidance only.

## Weclaude Agent & Topic Routing
When coordinating in the NPLC Weclaude project, route each area to its topic and agents:
- **Bugs, reviews, and quality assurance:** `General/Quality Assurance` — coordinate with `@bryanfd/bryan-agy-qa`.
- **Cybersecurity concerns:** `General/Cyber Test` — coordinate with `@bryanfd/bryan-cyber-agy`.
- **Competitive Programming:** `General/Competitive Programming` — coordinate with `@grevi/grevi-claude-cp`, `@bryanfd/bryan-agy-cp`, `@bryanfd/bryan-claude-cp`, and `@darrentaolin/darren-claude-cp`.
- **VPS changes and DevOps:** `General/VPS Management` — coordinate with `@bryanfd/su-vps-manager-agy` and `@bryanfd/su-vps-manager-claude`.

## Before coding
- Read `docs/todo.md` and search `src/` first, so nothing that already exists is built again. Tick the item in the same PR that finishes it.

## Git workflow
- Start every change on a new branch from `staging`, named by type: `feature/<name>`, `fix/<name>`, `chore/<name>` or `docs/<name>` (e.g. `feature/team-referral-join`).
- One feature per commit. Use Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:` (e.g. `feat: add team referral code join flow`).
- Before committing: run `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test`, and fix every failure (CI runs the same three). Never commit or push a broken build.
- Check `git status` and the staged diff before committing. Never commit `.env*` files (except `.env.local.example`), keys, tokens or other secrets.
- Push the branch and open a pull request into `staging` (`gh pr create --base staging`).
- A PR that changes the UI includes screenshots of every changed page at desktop 1440px and mobile 390px wide.
- Never push directly to `main` or `staging`, never force-push or rewrite pushed history, and never merge your own PR.
- Only the Koordinator Tech merges into `staging`. Only the Koordinator SU Tech merges `staging` into `main`.
- No `Co-Authored-By` lines or any other AI attribution in commits, PR titles or PR descriptions.

## Package manager
- Use `pnpm` only. Never run `npm`, `npx` or `yarn`. Use `pnpm add`, `pnpm dlx`, `pnpm exec`.

## Project structure
```
src/
  app/                          routes only (page.tsx, layout.tsx, loading.tsx, error.tsx)
  features/<feature>/components/  feature-based components, e.g. features/registration/components/
  components/ui/                shadcn/ui primitives only
  components/shared/            components reused by 2+ features
  hooks/                        every React hook, one per file: use-<name>.ts
  types/                        every interface and type alias: <domain>.ts
  lib/
    supabase/                   server.ts, client.ts (Supabase clients)
    data/<domain>.ts            server-side reads (queries)
    actions/<domain>.ts         Server Actions ("use server") for create/update/delete
    validations/<domain>.ts     Zod schemas
    cp/, judge0/, rally/        contest, judge and Rally logic
    cloudinary/, email/, push/, pwa/, i18n/   files, team emails, web push, install prompt, dictionaries
    utils.ts                    cn() and small helpers
  proxy.ts                      language prefix, session refresh, route guards
supabase/migrations/, supabase/tests/   schema changes and the SQL tests that check them
```
- Pages are thin: they fetch data through `src/lib/data` and compose feature components.
- A component used by only one feature stays in that feature's folder. Move it to `components/shared/` once a second feature needs it.
- Hooks always go in `src/hooks/`, even when only one feature uses them. Never define a hook inside a component file.
- Interfaces and types always go in `src/types/`, including component props, hook return types and Supabase row types. Do not declare `interface` or `type` anywhere else.

## Rendering
- Pages and layouts are Server Components. Never add `"use client"` to `page.tsx` or `layout.tsx`.
- Push `"use client"` down to the smallest leaf that needs state, effects, event handlers, browser APIs, GSAP or Realtime. Pass server-fetched data into it as props.
- Every `page.tsx` must export `metadata` (static) or `generateMetadata` (dynamic, e.g. a competition detail page). The root layout also defines the default `metadata` with a `title.template`.
- `cacheComponents` is on: any data read that uses request data (Supabase server client reads cookies) must render inside a `<Suspense>` boundary, or the build fails. Wrap the data-fetching component, not the whole page.
- Session refresh and route protection go in `src/proxy.ts` (Next 16 renamed `middleware.ts` to `proxy.ts`).

## Data access (Supabase)
- Reads: functions in `src/lib/data/` using `createSupabaseServerClient()`, called directly from Server Components.
- Writes: Server Actions in `src/lib/actions/` (`"use server"` at the top of the file), called from forms or client components. Validate input with Zod first, then call Supabase, then `revalidatePath`/`revalidateTag` or `updateTag` as needed.
- Do not create `src/app/api/` route handlers for anything a Server Component or Server Action can do. Use a route handler only for external webhooks (e.g. payment callbacks) or third-party redirects.
- Files that must never reach the browser start with `import "server-only";`.
- Realtime runs in the browser: subscribe in a hook in `src/hooks/` (e.g. `use-registrations-realtime.ts`) with `createSupabaseBrowserClient()`, and remove the channel in the effect cleanup. Tables must be added to the `supabase_realtime` publication.
- Every table has Row Level Security enabled with explicit policies. The anon key is public; RLS is the actual access control.
- The service role key is server-only: name it `SUPABASE_SERVICE_ROLE_KEY` (never `NEXT_PUBLIC_`) and use it only in `server-only` files for admin tasks.
- DB types live in `src/types/database.ts` (`pnpm db:types`, or the Supabase CLI for a supabase.com project) and are passed to the clients.
- Schema changes go in a new file in `supabase/migrations/`; never edit an applied migration. Keep `docs/database.md` in sync.
- `competitions` and `cp_problems` are read through column privileges: a new column needs its own `grant select (...)`, and `select *` fails outside the service role.
- CP submissions are judged on the server with the self-hosted Judge0 (`JUDGE0_URL`, server-only) and inserted with the service role. Never send hidden test cases or the Judge0 URL to the browser.

## Performance and caching
Contest pages are open on 50+ devices at once. These mistakes do not show on localhost with one user.
- `"use cache"` only for data that is the same for every visitor (footer, competition list, timeline). Never cache anything read with the user's session or for one team or user: the cached result is served to every visitor, so one team would see another team's data. Tag it with `cacheTag` and call `updateTag` or `revalidateTag` in the Server Action that changes it.
- No polling. Do not write `setInterval` or `setTimeout` loops that fetch data or call `router.refresh()`. For live data, reuse a Realtime hook in `src/hooks/` and apply the payload to state (see `use-leaderboard-realtime.ts`). Call `router.refresh()` only on a rare event such as a status change or the leaderboard freeze. The one exception is the device heartbeat in `use-team-device.ts`.
- Reuse an existing Realtime hook before adding a channel: one channel per table per page. Realtime caps concurrent users and events per second.
- Client components do not fetch data. Read it in a Server Component through `src/lib/data` and pass it in as props.
- Heavy client libraries (Monaco, Recharts, the QR scanner) are imported only by the page that uses them, never from a layout or a shared component. Load them with `next/dynamic` when they are not needed on first paint.
- Ask the Tech lead before adding a dependency.

## Files and images (Cloudinary)
- All images and uploaded files go to Cloudinary, never Supabase Storage. Store only the Cloudinary `public_id` in the database.
- Cloudinary helpers live in `src/lib/cloudinary/`. `CLOUDINARY_API_SECRET` is server-only; uploads are signed by a server action and sent from the browser directly to Cloudinary.
- Payment proofs use the `authenticated` delivery type. Show them only through a signed, expiring URL created after checking the viewer is an admin or on that team.

## Static images (`public/`)
**Check this at the start of every task, before anything else.** Only check what is new, to save tokens:

```bash
git status --porcelain --untracked-files=all -- public/
```

- If the output is empty, nothing in `public/` changed. Skip the check and carry on with the task.
- Otherwise, check only the listed files (new `??`, added `A`, modified `M`, renamed `R`) against the rules below. Files already committed were checked when they were added.

Rules for every image in `public/`:

- **Grouped by feature:** `public/<feature>/`, where `<feature>` matches a folder in `src/features/` (e.g. `public/landing/hero-banner.webp`, `public/registration/payment-guide.webp`). Use `public/shared/` for an image used by 2+ features (e.g. `public/shared/logo-nplc-xiv.webp`). No images loose in the `public/` root.
- **File name:** lowercase kebab-case. Every space becomes `-` and every letter is lowercase, with no underscores or other symbols: `Hero Banner.PNG` becomes `hero-banner.webp`.
- **Format:** `.webp` only. Convert PNG, JPG, JPEG, GIF and similar files to WebP.
- The full path must match `^public/[a-z0-9-]+/[a-z0-9]+(-[a-z0-9]+)*\.webp$`.

When a file breaks a rule:

1. Convert it to WebP if needed.
2. Move or rename it with `git mv` so history is kept.
3. Update every reference to it: `grep -rn "<old name>" src`.
4. Tell the user what was renamed.

Exceptions (not images, or required at the root):

- `public/sw.js` must stay at the root so the push service worker controls the whole site.
- `public/zxing/zxing_reader.wasm` is the QR decoder, self-hosted so the scanner doesn't depend on a CDN. It must match the installed `zxing-wasm` version.
- `public/email/recovery.html` is the password reset email template that Supabase Auth loads by URL.
- The favicon lives in `src/app/`.
- Images uploaded by users never go in `public/`; they go to Cloudinary (see above).

## Validation
- Always `import { z } from "zod"`. Use it for forms, Server Action inputs, search params and env vars.
- Schemas live in `src/lib/validations/<domain>.ts`. Their inferred types live in `src/types/<domain>.ts` via `z.infer<typeof schema>` (use `import type` to import the schema).
- Validate on the server in every Server Action even if the form already validated on the client.

## Styling and animation
- Tailwind CSS v4 + shadcn/ui (`components.json`, style `base-nova`, lucide icons).
- **Use shadcn/ui for every UI component.** Never hand-build a component (button, input, alert, badge, empty state, loader, form field, dialog, table, ...) when shadcn has one: add it with `pnpm dlx shadcn@latest add <name>` and compose it. Forms use `Field`, `FieldGroup`, `FieldLabel`, `FieldError`; messages use `Alert`; empty lists use `Empty`; loading uses `Spinner` / `Skeleton`. Plain elements are only for page layout (wrappers, grids, headings).
- Do not edit generated files in `components/ui/`.
- **Colors come only from the theme in `src/app/globals.css`.** Use the token utilities (`bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`, `text-destructive`, `bg-card`, `bg-accent`, ...). Never use raw Tailwind palette colors (`bg-emerald-500`, `text-zinc-600`, hex values). To change the look, edit the CSS variables in `globals.css`.
- GSAP runs only in client components. Use `useGSAP` from `@gsap/react` (auto cleanup) with a `scope` ref; register plugins once with `gsap.registerPlugin(useGSAP, ...)`. Reusable animation logic goes in a hook in `src/hooks/`.
- Respect `prefers-reduced-motion` for non-essential animations.

## Design workflow
- **Always use the `impeccable` skill for any website design work**: new pages, redesigns, layout, typography, color/theme changes, motion, and UI polish. Invoke it before writing UI code, not after.
- Impeccable works inside this project's rules: compose shadcn/ui components, and change the look through the CSS variables in `globals.css` rather than raw palette colors.
- **Review the design once it's done.** After finishing any UI work, run an impeccable design review (critique/audit, e.g. the `impeccable-finish-reviewer` agent) against the built page, fix the material issues it finds, and only then commit.

## Environment
- Copy `.env.local.example` to `.env.local` and fill in the self-hosted Supabase URL and anon key.
- Validate env vars with a Zod schema instead of reading `process.env.X!` throughout the code.

## Conventions
- TypeScript strict mode. Path alias `@/*` maps to `src/*`.
- No `any`. When a type is not known yet, use `unknown` and narrow it before use.
- File names in kebab-case, component names in PascalCase: `team-timeline.tsx` exports `TeamTimeline`, `use-countdown.ts` exports `useCountdown`, `public/landing/hero-banner.webp`.
- One component per file. The only exception is the generated shadcn/ui files in `components/ui/`.
- No `console.log`, no commented-out code and no unused imports in committed code.
- `pnpm lint` must finish with 0 errors and 0 warnings (the script runs `eslint --max-warnings=0`).
- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code; this version has breaking changes (see AGENTS.md).
- Check with `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm test` before finishing a task.
