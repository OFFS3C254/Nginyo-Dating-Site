# Documentation

**Document 7 of 7**

## The documentation set

Nginyo keeps ten living documents, split by who reads them. The six for building and running the code live in the repository, so they change in the same commit as the code they describe.

| Document | Reader | Lives in | Updated when |
| --- | --- | --- | --- |
| Planning documents 1–7 (this doc) | You, Claude Code | `docs/` as Markdown, plus this Claude Doc | A product decision changes |
| `CLAUDE.md` | Claude Code | Repository root | A rule, folder or tool changes |
| `README.md` | Any developer, including future you | Repository root | Setup steps or scripts change |
| `docs/decisions.md` | You, future developers | `docs/` | Any choice that would be expensive to reverse |
| `CHANGELOG.md` | You, moderators | Repository root | Every merge to `main` |
| Moderator handbook | Moderators and admins | `docs/moderation.md`, linked from the admin dashboard | A rule or action changes |
| Runbooks | Owner and admins | `docs/runbooks.md` | After every incident |
| Member help centre | Members | `/help` pages in the app | A feature or rule changes |
| Terms, privacy policy, community rules | Members, regulators | `/terms`, `/privacy`, `/rules` | Reviewed by a lawyer before launch and after any change to data use |
| Style preview | You, designers | [Nginyo style preview](https://claude.ai/artifact/LVmfAx6rophJ4CUnU3cRP1) | The design tokens change |

## CLAUDE.md

This is the file Claude Code reads at the start of every session. The final prompt creates it word for word; after that, edit it whenever a rule changes.

```markdown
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
PayHero (M-Pesa STK push), Google login, selfies checked by staff,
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
```

## README outline

The README gets a new developer from a fresh clone to a running app in under 15 minutes. It has seven short sections:

1. **What Nginyo is**: two sentences, plus links to `docs/` and the style preview.
2. **Requirements**: Node.js LTS, pnpm, Docker Desktop, Supabase CLI, Git.
3. **First run**: clone, `pnpm install`, copy `.env.example` to `.env.local`, `supabase start`, `supabase db reset` (loads seed data), `pnpm dev`, open localhost:3000.
4. **Test accounts**: `pnpm login:test <n>` for made-up members, and how to make yourself the first owner.
5. **Scripts**: what each `pnpm` and `supabase` command does.
6. **Testing payments and webhooks locally**: start a tunnel, set `PAYHERO_CALLBACK_URL`, make a KES 1 test payment.
7. **Project rules**: a pointer to `CLAUDE.md` and the non-negotiable rules.

## Moderator handbook

Moderators decide the same way every time by following this table. When in doubt, they suspend first and ask an admin; a wrong suspension can be undone, harm to a member cannot.

| Problem | Examples | Action | Notes |
| --- | --- | --- | --- |
| Possible minor | Looks under 18, mentions school form, age doubts in a report | Suspend at once; the owner decides and bans if confirmed | Never contact the person for photos or ID outside the app |
| Selling or buying sex | Rates, “services”, “support” in exchange for meeting, payment requests | Permanent ban, Google account blocked | First offence too; no warnings |
| Threats or violence | Threatening messages, stalking, sharing someone’s private photos | Permanent ban | Keep evidence; owner decides on reporting to police |
| Scam or fake profile | Stolen photos, asks for money or M-Pesa, crypto pitches | Permanent ban | Warn matched members in the app |
| Harassment | Repeated unwanted messages, insults, slurs | Warn first; suspend 7 days on repeat; ban on third | Count is per member, kept in their record |
| Explicit photo or content | Nudity, sexual photos, sexual bios | Remove content and warn; suspend on repeat | Sightengine catches most photos; bios and chats need eyes |
| Contact details early | Phone number or social handle in bio or first messages | Remove and remind of the rules | Not banned on its own unless paired with selling or scams |
| Report not upheld | Nothing breaks the rules | Dismiss | Reporter is told it was reviewed; the block they made stays |

Every action needs a short written reason, which goes in the audit log. Moderators never share member details outside the dashboard.

## Runbooks

Each runbook says how you’ll notice the problem and the first steps to take, in order. After any incident, add what you learned to `docs/runbooks.md`.

| Incident | How you’ll notice | First steps |
| --- | --- | --- |
| Member paid but Premium did not start | Member complaint; payment stuck as pending in the ledger | 1. Find the payment by phone number. 2. Run the PayHero status check from the dashboard. 3. If the payment has no PayHero reference but the money is in the M-Pesa statement, match its M-Pesa code on the payments page. Otherwise give Premium by hand from the member’s page and write the code in the reason. 4. Check the callback URL and Sentry for errors. |
| Nobody can log in | Sign-ups stop; “Google sign-in didn’t work” in the logs | 1. Check Google’s status page and that the OAuth client still exists and is published. 2. Check the Google keys and redirect address in Supabase. 3. Post a status note. |
| Selfie checks pile up | The selfie queue is longer than a day | 1. Ask every moderator to clear it, oldest first. 2. Pause sign-up ads until it is empty. Never approve without looking. |
| Suspected minor on the platform | Report, moderator review or photo check | 1. Suspend the account at once. 2. Keep the records; do not delete. 3. Owner reviews within 24 hours and decides on reporting. |
| Data breach or leaked keys | Sentry alert, unusual database activity, a key seen in public | 1. Rotate the affected keys in Vercel and Supabase. 2. Lock affected accounts. 3. Find what was exposed. 4. Notify the Data Protection Commissioner within 72 hours and affected members, with the lawyer’s advice. |
| Site down or very slow | Uptime alert, member complaints | 1. Check Vercel and Supabase status pages. 2. Roll back the last deploy in Vercel if it started after a release. 3. Post a status note on social media. |

## Member help centre

The help centre answers the questions members ask before they contact anyone. At launch it has five groups of short articles, each in the voice set out in Document 5.

- **Getting started:** creating an account, why we ask for your date of birth, adding good photos, installing Nginyo on your phone.
- **Verification:** what the selfie check is, why nobody sees you before it, when the selfie is deleted, what to do if it is refused.
- **Premium and payments:** what Premium includes, paying with M-Pesa, the payment went through but Premium didn’t start, renewing, refunds.
- **Safety:** meeting someone for the first time, spotting scams and money requests, blocking and reporting, what happens after you report.
- **Your account and privacy:** pausing, hiding your distance, deleting your account, requesting your data.

## Decision log and changelog

Two short files keep the project’s memory, so neither you nor Claude Code has to guess why something is the way it is.

**`docs/decisions.md`**: one entry per hard-to-reverse choice, newest first, in this shape:

```markdown
## 2026-12-17: PayHero for M-Pesa payments
Decision: PayHero is the payment gateway; IntaSend is the backup.
Why: STK push to our own Till or Paybill through one API.
Consequence: payments go through lib/payments so the gateway can change.
```

It starts with the decisions already made in these documents: three launch cities together, PayHero, prices set by admins, manual M-Pesa renewal, local development until the name and domain are final, and the Jacaranda and Flame design.

**`CHANGELOG.md`**: one line per change members or moderators would notice, grouped by release (Added, Changed, Fixed), newest release first. Claude Code adds the line in the same pull request as the change.
