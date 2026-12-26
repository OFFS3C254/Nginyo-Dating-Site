# Development plan

**Document 6 of 7**

## Roadmap

The MVP is built in eight phases over about ten weeks, all on your PC (localhost) until the brand name and domain are final. Payment, SMS and ID approvals start in week 1 so they are ready before the phases that need them.

![Build roadmap: 8 phases over 10 weeks](diagrams/build-roadmap.png)

Launch happens only when every launch criterion in Document 3 is ticked, not on a fixed date.

## Phases in detail

Each phase ends with something you can open and use on localhost, and with its tests passing. Weeks assume one person working with Claude Code most evenings and weekends; adjust once phase 1 shows the real pace.

| Phase | Weeks | What gets built | Done when |
| --- | --- | --- | --- |
| 0. Foundation | 1 | Next.js 16 project, Tailwind tokens from Document 5, fonts, shadcn/ui, Supabase running locally, CLAUDE.md, GitHub repo, CI checks | `pnpm dev` shows the styled landing page; lint, types and tests run on every push |
| 1. Sign-up and onboarding | 2 | Phone + SMS code (Africa’s Talking sandbox), date-of-birth 18+ block, basics, photo upload with Sightengine check, community rules, landing page | A new test member gets from phone number to an empty Discover screen; an under-18 date is blocked |
| 2. Verification and profiles | 3 | Smile ID selfie check and Verified seal, own profile and edit, other members’ profiles, settings (pause, hide distance, delete) | Selfie pass and fail both behave as in Document 4; deleting an account hides it at once |
| 3. Discovery and matching | 4–5 | Card deck with swipe and buttons, filters, PostGIS distance, likes, passes, daily like limit, match screen with petals | Two test members can like each other and see the match screen |
| 4. Chat and safety | 6 | Real-time chat, message rule flags, unmatch, block, report, push notifications | Messages arrive live; a message with a phone number lands in the moderation queue |
| 5. Premium and payments | 7 | Plans from the database, PayHero STK push, callback and status check, Premium features, expiry job, SMS receipts and reminders | A KES 1 test payment starts Premium; a cancelled one does not; expiry switches Premium off |
| 6. Admin dashboard | 8 | Overview, moderation queues, member records, payments ledger, plans and prices, banned words, staff roles, audit log | A moderator can ban a test member and an admin can change a price, both logged |
| 7. Hardening and launch prep | 9–10 | Security and RLS tests, Playwright journeys, speed tuning, PWA install, legal pages, staging deploy, private beta with early members | Every launch criterion in Document 3 is ticked |

## Approvals to run in parallel

Outside approvals take longer than the code, so they start in week 1 while building happens locally with sandbox keys.

| Approval | Start | Needed by | Blocks if late |
| --- | --- | --- | --- |
| PayHero account linked to an M-Pesa Till or Paybill, plus written OK for a dating app | Week 1 | Phase 5 (week 7) | Real payments; sandbox testing can continue |
| Africa’s Talking sender ID (3–14 business days) | Week 1 | Phase 7 (week 9) | Branded SMS; codes can still go out from the shared sender |
| Smile ID account and test keys | Week 1 | Phase 2 (week 3) | Selfie verification |
| Business registration and KRA PIN | Week 1 | Before PayHero and Smile ID go live | All live payments and checks |
| Lawyer review of terms, privacy policy and community rules | Week 6 | Phase 7 | Launch |
| ODPC registration as a data controller | Week 6 | Launch | Launch |
| Brand name and domain | Any time | Staging deploy (week 9) | Staging and production only; local work continues |

## Project structure

One repository, `nginyo`, organised by feature so each phase touches as few folders as possible. Route groups keep public pages, the member app and admin apart, each with its own layout and access check.

```
nginyo/
├─ CLAUDE.md                  rules Claude Code reads every session
├─ docs/                      the seven planning documents as Markdown
├─ app/
│  ├─ (public)/               landing, safety, rules, terms, privacy
│  ├─ (auth)/                 signup, signup/verify, onboarding/*
│  ├─ (member)/               discover, likes, matches, chat/[id], profile,
│  │                          u/[id], premium, settings, verify, blocked
│  ├─ admin/                  overview, reports, photos, messages, members,
│  │                          payments, plans, rules, team
│  ├─ api/
│  │  ├─ payhero/callback/     M-Pesa payment results
│  │  ├─ smileid/callback/     verification results
│  │  └─ sms/delivery/         Africa's Talking delivery reports
│  ├─ globals.css             design tokens from Document 5
│  └─ manifest.ts             PWA manifest
├─ components/
│  ├─ ui/                     shadcn/ui primitives, restyled
│  └─ nginyo/                 ProfileCard, LikeButton, VerifiedSeal, ChatBubble…
├─ lib/
│  ├─ supabase/               server and browser clients
│  ├─ payments/               PaymentProvider interface + PayHero adapter
│  ├─ sms/                    Africa's Talking client
│  ├─ verification/           Smile ID client
│  ├─ moderation/             banned-terms rules, Sightengine client
│  └─ validation/             Zod schemas
├─ messages/en.json           every piece of copy (Swahili added later)
├─ supabase/
│  ├─ migrations/             SQL: tables, RLS policies, functions
│  ├─ functions/              Edge Functions: SMS hook, expiry and reminders
│  └─ seed.sql                test members, plans, banned terms
├─ tests/
│  ├─ unit/                   Vitest
│  └─ e2e/                    Playwright, phone-sized
└─ .env.example               every variable, no real values
```

## Database tables

Twenty-seven tables in Supabase Postgres, each with row-level security on from its first migration. Sensitive columns (date of birth, phone number, verification results) are readable only by the member themselves and staff. Other members see a profile only through `member_profile()`, which gives an age, the area and approved photos.

| Table | Holds | Key rules |
| --- | --- | --- |
| `profiles` | Name, gender, who they want to see, looking for, bio, town, status (onboarding, active, paused, suspended, banned), verified flag, hide distance, deleted at. Location comes from the town | Others see only public fields of active, verified-or-not profiles; never date of birth or phone |
| `profile_private` | Date of birth, kept apart because row-level security protects rows, not columns | Member reads own; written once by the server; a database trigger refuses under-18 dates and any change |
| `counties`, `towns` | Counties open for sign-up, and the areas in them with an approximate centre point | Members read open ones; staff edit |
| `consents` | What a member agreed to (sensitive data, community rules), which wording version, when | Member reads own; insert only, by the server |
| `signup_blocks` | Keyed hash of a phone number blocked as under 18, until the day they turn 18 | Server only |
| `photos` | Storage path, order, moderation status | Only approved photos are visible to others |
| `verifications` | Smile ID job, result (submitted, passed, review, refused, error), reason, which photo was compared, date. No images | Member reads own; written only by the server from Smile ID's answer; 3 tries a day |
| `likes` | From, to, created at; passes stored with a flag | A member reads only likes they gave; free members get a count of likes received, Premium the list (Phase 5) |
| `discovery_filters` | Age range, county (own, one or all), verified only; Premium: distance, looking for, active recently. Who to see stays in `profiles.show_me` | Member reads own; written by the server; never below 18 |
| `matches` | The two members, created at, unmatched at, when each has seen it | Only the two members, until unmatched; neither can read whether the other has seen it |
| `messages` | Match, sender, body, sent at, read at, an ID made by the sender's phone so a retry isn't sent twice | Only the two members, until unmatched or blocked; written by the server, only when the sender is verified |
| `message_flags` | Copy of a message that broke the rules, the kinds found, status | Server only; erased 90 days after the case is closed |
| `blocks` | Who blocked whom | Member reads the blocks they made; blocked pairs never appear to each other anywhere |
| `reports` | Reporter, reported member, reason, details, copy of the last 50 messages, status | Server only; 10 a day; erased 90 days after the case is closed. The `moderation_queue` view lists reports, flags, waiting photos, unclear selfies and suspected minors, minors first |
| `plans` | Name, length in days, price in KES, active flag, sort order | Everyone reads active plans; owner and admin edit |
| `subscriptions` | Member, payment or grant, starts, ends, reminders sent | Member reads own; written by `settle_payment()` after PayHero’s own answer, or by an owner or admin through `staff_grant_premium()` and `staff_match_payment()` |
| `payments` | Member, plan, price and length as bought, phone, PayHero reference, M-Pesa receipt, status (pending, paid, failed, unconfirmed), reason | Member reads own, except the PayHero reference; server writes; kept without the member when an account is erased; refund date and M-Pesa code added by staff |
| `app_settings` | Free daily likes, reminder days and other admin-set values | Staff edit |
| `banned_terms` | Word or phrase and its kind (contact, money, sale). Patterns for phone numbers, links, handles and prices are in `text_rule_break()` | Staff only; checked by the database when a bio is saved |
| `moderation_actions` | Member, staff member, action, category, reason, date | Server only, insert only; erased with the account |
| `member_holds` | Why an account is suspended or banned, its status before, and until when | Server only; members are never told that they are suspected of being a minor |
| `member_notices` | Warnings and other messages from moderators, and when each was dismissed | Member reads own; written by the server |
| `premium_grants` | Premium given by hand: member, days, reason, staff name | Server only, insert only |
| `staff` | User, name, role (owner, admin, moderator) | Server only; the owner manages it at `/admin/team` |
| `audit_log` | Who did what to which record, when, why, with prices and settings before and after | Insert only, enforced by a trigger; the owner reads it at `/admin/log` |
| `push_subscriptions` | Member’s device push endpoint and keys | Member only |

## Environment variables

These go in `.env.local` on your PC and in Vercel and Supabase settings later. The repository only ever holds `.env.example` with empty values.

```
# Site (the public https address, for callbacks and links)
NEXT_PUBLIC_SITE_URL=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Sign-up (scrambles blocked phone numbers)
PHONE_HASH_SECRET=

# Continue with Google
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# PayHero (M-Pesa)
PAYHERO_API_USERNAME=
PAYHERO_API_PASSWORD=
PAYHERO_CHANNEL_ID=
PAYHERO_CALLBACK_URL=

# Africa's Talking (SMS)
AT_USERNAME=sandbox
AT_API_KEY=
AT_SENDER_ID=
SEND_SMS_HOOK_SECRET=

# Smile ID
SMILEID_PARTNER_ID=
SMILEID_API_KEY=
SMILEID_ENVIRONMENT=sandbox

# Moderation
SIGHTENGINE_API_USER=
SIGHTENGINE_API_SECRET=
ANTHROPIC_API_KEY=

# Scheduled jobs (Vercel Cron sends it; erases deleted accounts daily)
CRON_SECRET=

# Notifications, security, analytics
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
RESEND_API_KEY=
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
SENTRY_DSN=
NEXT_PUBLIC_POSTHOG_KEY=
```

## How to work with Claude Code

Claude Code works best in short, focused sessions with the plan written down where it can read it. These seven documents go into `docs/`, and `CLAUDE.md` points to them.

1. **Start each phase on its own branch** (`git switch -c phase-3-discovery`) and open Claude Code in the project folder in VS Code’s terminal.
2. **Ask for a plan first.** “Read CLAUDE.md and docs/, then plan phase 3. Don’t write code yet.” Read the plan and correct it before saying go.
3. **Build in slices.** One screen or one feature at a time, each ending with a working page on localhost and its tests.
4. **Check it yourself** on a phone-sized browser window (Chrome DevTools, 360 px) and in dark mode.
5. **Commit after every working slice** with a clear message, so any bad change is one `git revert` away.
6. **Open a pull request** at the end of the phase, let CI run, and merge to `main` only when the phase’s “done when” is true.
7. **Never paste real keys into the chat.** Keys live only in `.env.local`; Claude Code reads names, not values.
8. **Update the docs when a decision changes**, so the next session builds from the truth.

`CLAUDE.md` holds the standing rules: the stack, folder layout, design tokens, naming, “no commercial-sex features, ever”, “RLS on every table”, “all copy in messages/en.json”, and “run lint, types and tests before saying a task is done”. The final prompt after Document 7 creates this file for you.

## Testing and quality checks

Seven kinds of checks run before anything is merged or launched, and the launch criteria in Document 3 are the final gate.

| Check | Tool | Runs | Covers |
| --- | --- | --- | --- |
| Lint and types | ESLint, TypeScript | Every save and every push | Code mistakes, unsafe types |
| Unit tests | Vitest | Every push | Age check, like limits, price-per-day maths, plan start and end dates, banned-term matching, phone number formatting |
| Database security tests | Supabase test runner (pgTAP) | Every push touching `supabase/` | Each RLS rule: a member cannot read another’s messages, date of birth, payments or private photos |
| End-to-end journeys | Playwright at 360 px | Every pull request | Sign up, verify, like, match, chat, report, pay (PayHero sandbox), admin ban |
| Speed | Lighthouse on staging | Before launch and each release | Largest Contentful Paint under 2.5 s on a mid-range Android profile |
| Accessibility | axe in Playwright, plus a manual pass | Every pull request; manual before launch | The checklist in Document 5 |
| Real-phone test | A budget Android and an iPhone on 4G | End of phases 1, 3, 5 and 7 | Install as app, push notifications, STK prompt, camera selfie |
