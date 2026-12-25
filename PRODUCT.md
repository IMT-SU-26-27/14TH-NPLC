# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Participants:** Indonesian high-school students (identified by NISN) competing in teams. A team leader creates the team, pays the registration fee by bank transfer and tracks the review; members join with the team's code. They use the site on phones and laptops about equally; the competitive programming contest itself is done on laptops.
- **Admins:** the organizing committee. They manage competitions, review payment proofs, accept or reject teams with a reason, write contest problems, start/stop the live contest and run the Rally session.
- **LO (Liaison Officers):** committee members who run the Rally posts. An admin creates their account; they only see their own posts, scan a team's QR on their phone and record win, lose or draw.

## Product Purpose

Registration and contest platform for the 14th NPLC (National Programming & Logic Competition). It replaces manual sign-up and payment checking: teams register online, pay by bank transfer, and see exactly where their registration stands. Accepted competitive programming teams compete online with real-time judging (self-hosted Judge0) and a live leaderboard. Success means every team knows its status without contacting the committee, and the contest runs without manual scoring.

## Operating Context

- Several competitions can run at once. Currently: Competitive Programming (contest on this site: online preliminary round, offline final) and Category 2, Logic Rally Games (posts scored by LOs on their phones, with a live Rally leaderboard).
- Payment is manual: the leader transfers the fee plus a unique code of 2 (Rp 85.000 is sent as Rp 85.002) to the BCA account shown on the registration form, with the note NPLC-<leader name>, uploads the proof with the sender's name, and an admin matches it against the bank statement. No payment gateway (no Midtrans/Xendit). The site also supports a QRIS image per competition; it is not used at the moment.
- The CP contest opens only when an admin presses start; participants wait in a waiting room until then. One device per team can be active in the contest, and leaving the contest page is logged for the admins. The leaderboard closes for participants 15 minutes before the end. Problems are levels with sample and hidden test cases; languages are Python, C++ and Java.
- Times are Indonesian Western Time (WIB).

## Capabilities and Constraints

- Email/password sign-in. Google sign-in is planned later; accounts with the same email must link.
- Team size per competition is set by the admin. Team names are fixed once created. Members join with the team's code; after that only an admin changes a team's members (leaders cannot remove members and members cannot leave).
- Only accepted registrations count toward "registered" totals.
- Stack is fixed: Next.js 16 (App Router, Cache Components), self-hosted Supabase (Postgres, Auth, Realtime), Cloudinary for files, shadcn/ui components only, colors only from the theme in `globals.css`.
- **Language:** bilingual, Bahasa Indonesia by default with an English option.

## Brand Commitments

- Name: "14th NPLC", with the logo "NPLC XIV" and the theme "Decode the Unknown". The final logo, mascot, palette and decorative assets come from the event's master design (masdes).
- **Visual direction (replaces the 2026-10-15 "clean dashboard" preference):** the masdes world on public first impressions, and a calm, dense product dashboard on working screens. Home, sign-in and sign-up carry the wave, sparkle and mascot artwork. Dashboard, admin and contest screens stay clean, with brand expressed through the logo, palette and type.
- **Source of truth:** the Figma file [NPLC XIV – Website (Final)](https://www.figma.com/design/KmXmjSDV3syoSzru6OZ6PJ).
- **Font licensing:** the masdes display fonts (Neuropol, Ethnocentric, Xirod, Bitsumishi) must not be installed on the web. They appear only inside the logo image.
- The admin dashboard must show registrations over time for Competitive Programming and Category 2.

## Evidence on Hand

- No sponsor logos, past-winner stories, statistics, testimonials or prize details have been provided. Do not invent them.

## Product Principles

1. Status is never a mystery: every team can see where it stands and why.
2. Fair contest above all: timing, judging and the leaderboard must be trustworthy and identical for every team.
3. Admin work is fast and checkable: find any team in seconds, decide with the evidence in view.
4. Works on a student's phone as well as on a laptop.
