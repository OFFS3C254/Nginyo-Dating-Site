# Nginyo Kenya — rules for Claude Code

Nginyo is a mobile-first dating web app (PWA) for verified Kenyan adults (18+)
in Nairobi, Mombasa and Kisumu. Members meet as themselves for dating, casual
dating or friendship. Premium is paid by M-Pesa through PayHero.

## Read first
- docs/01-prd.md, 02-tech-stack.md, 03-mvp-scope.md, 04-user-flows.md,
  05-ui-design.md, 06-development-plan.md, 07-documentation.md
- Build only what docs/03-mvp-scope.md puts in the MVP unless told otherwise.

## Non-negotiable rules
- No feature may let anyone advertise, sell or buy sex: no rates, no
  "services", no paid listings. If a request would allow it, stop and say so.
- Adults only: block sign-up under 18; never weaken age or verification checks.
- Row-level security on every table, from the migration that creates it.
  Add a pgTAP test for each policy.
- Never expose date of birth, phone number, verification data or ID images
  to other members. Photos only through signed URLs from private buckets.
- Secrets only from environment variables. Never print, log or commit them.
- Premium starts only after a confirmed PayHero callback or status check,
  never on the client's word.

## Stack
Next.js 16 (App Router, React 19, TypeScript strict), Tailwind CSS v4,
shadcn/ui, Motion, Serwist (PWA), Supabase (Postgres + PostGIS, Auth,
Storage, Realtime, Edge Functions, pg_cron), Zod, Upstash Redis rate limits,
PayHero (M-Pesa STK push), Africa's Talking (SMS), Smile ID (selfie),
Sightengine (photo check), Resend, Web Push, Sentry, PostHog. pnpm only.

## Layout
app/(public), app/(auth), app/(member), app/admin, app/api/* for webhooks;
components/ui (shadcn), components/nginyo (our components); lib/* for
clients; supabase/migrations, supabase/functions, supabase/seed.sql;
messages/en.json for all copy; tests/unit and tests/e2e.

## Design
- Use only the tokens in app/globals.css (jacaranda, flame, acacia, marigold,
  ink, ink-muted, paper, surface, line). No new colours, no gradients except
  the photo scrim, no emoji.
- Fonts: Familjen Grotesk (headings), Atkinson Hyperlegible Next (body).
- Mobile first at 360 px; member app max width 480 px; dark mode via
  prefers-color-scheme.
- One jacaranda primary button per screen. Flame only for Like, matches and
  unread counts. Acacia only for Verified and confirmed payments.
- Sentence case. All user-facing text in messages/en.json, written as in
  docs/05-ui-design.md (Voice and copy).
- Tap targets 44 px+, visible focus, alt text, reduced motion respected.

## Working style
- Plan first, then build in small slices; each slice ends with a working page
  and tests.
- Payments go through lib/payments PaymentProvider; PayHero is one adapter.
- Plan prices, free likes and reminder days come from the database, never
  hard-coded.
- Before saying a task is done: pnpm lint, pnpm typecheck, pnpm test, and
  Playwright for any changed user journey. Report results honestly.
- Update docs/ and CHANGELOG.md when behaviour changes; add to
  docs/decisions.md when a choice is hard to reverse.

## Commands
pnpm dev | pnpm lint | pnpm typecheck | pnpm test | pnpm test:e2e |
supabase start | supabase db reset | supabase test db
