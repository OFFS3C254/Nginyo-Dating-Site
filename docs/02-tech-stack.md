# Tech stack, tools and APIs

**Document 2 of 7**

## Stack at a glance

Nginyo runs as one Next.js app on Vercel with Supabase behind it. PayHero handles M-Pesa, Africa’s Talking sends SMS and Smile ID verifies faces and IDs. Claude Code works well with this stack: one TypeScript codebase, well-documented services, few moving parts.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) with React 19 and TypeScript | Server rendering for speed on budget phones; pages and API in one project |
| Styling and UI | Tailwind CSS v4, shadcn/ui (Radix primitives), Motion for animation | Full control of a custom look, accessible components, no template feel |
| Installable app | Serwist service worker + web app manifest | Home-screen install, offline page, push notifications |
| Database | Supabase Postgres with PostGIS | Relational data, distance search, row-level security on every table |
| Auth | Supabase Auth: phone OTP (SMS sent by Africa’s Talking via the Send SMS hook) and Google | Phone-first sign-in that Kenyans expect |
| File storage | Supabase Storage, private buckets, signed URLs | Photos never sit on public links |
| Real-time chat | Supabase Realtime | Live messages and typing status without a separate chat vendor |
| Background jobs | Supabase Edge Functions + pg\_cron | Plan expiry, renewal reminders, moderation queues |
| Validation | Zod | One schema for forms, API inputs and webhooks |
| Rate limiting | Upstash Redis | Limits on OTPs, likes and messages to stop abuse |
| Hosting | Vercel (app) + Cloudflare (DNS, firewall, Turnstile bot check) | Fast global edge, easy previews, protection from bot sign-ups |

## Architecture

The phone talks to the Next.js app through Cloudflare. The app and Supabase are the only parts that hold keys for outside services.

![System architecture](diagrams/architecture.png)

```mermaid
flowchart TB
  M["Member on a phone (installed PWA)"] --> CF["Cloudflare: DNS, firewall, Turnstile bot check"]
  A["Admin and moderators (browser)"] --> CF
  CF --> APP["Next.js app on Vercel: pages, server actions, API routes, webhooks, admin"]
  APP <--> SB[("Supabase: Postgres + PostGIS + RLS, Auth, Storage, Realtime, Edge Functions + cron")]
  M -.->|realtime chat (RLS decides access)| SB
  APP --> PH["PayHero: M-Pesa STK push"]
  PH -.->|payment callback| APP
  SB --> AT["Africa's Talking: OTP codes, reminders"]
  APP --> SID["Smile ID: selfie liveness"]
  APP --> MOD["Moderation: Sightengine images, Claude text checks"]
  APP --> N["Notifications: Resend email, Web Push"]
```

Chat messages are the one exception: the phone subscribes to Supabase Realtime directly, and row-level security decides what it may read.

## Payments: M-Pesa gateway

The gateway is PayHero, with IntaSend as the backup. PayHero sends M-Pesa STK push requests to your own Till or Paybill through one API. The code wraps payments behind one interface, so switching gateways means changing one adapter.

| Gateway | Dating businesses | M-Pesa | Notes |
| --- | --- | --- | --- |
| [PayHero](https://docs.payhero.co.ke) (chosen) | No published policy found; confirm in writing | [STK push to your own Till, Paybill or bank account](https://docs.payhero.co.ke/pay-hero-developer-apis/post-initiate-mpesa-stk-push-request) | Payment status by callback and a [transaction-status lookup](https://context7.com/websites/payhero_co_ke/llms.txt?tokens=10000); API costs drawn from a prepaid service wallet |
| [IntaSend](https://support.intasend.com/portal/en/kb/articles/restricted-businesses) (backup) | Restricts only sexually oriented dating; general dating not listed | STK push | Get written confirmation before going live |
| [Paystack](https://support.paystack.com/en/articles/2129730) (alternative) | Listed as supported under Digital Services | [STK push, Paybill and Till](https://paystack.com/docs/v2/ke/payments/channels/mpesa) | Fallback if PayHero declines the category |
| Safaricom Daraja (direct) | Safaricom decides at Paybill/Till application | M-Pesa Express (STK push) | No middleman fees, but more setup; a later option |

Before building payments: tell PayHero in writing that Nginyo is a verified-adult dating app with M-Pesa subscriptions, and keep their answer. If PayHero declines, Paystack is the next choice. Plan prices are read from the database, so admins can change them without a code release.

## Third-party services and APIs

The app relies on twelve outside services. Most are free at launch volumes, and the real running costs are SMS, ID checks and payment fees. Costs marked approximate should be checked when each account is opened.

| Service | Used for | How it is billed |
| --- | --- | --- |
| [PayHero](https://docs.payhero.co.ke) | M-Pesa STK push, payment webhooks | Transaction fees, with API costs paid from a prepaid service wallet |
| [Africa’s Talking](https://help.africastalking.com/en/articles/2298172-what-can-i-do-with-the-payments-api-in-kenya) | OTP codes, receipts, renewal reminders by SMS | About KES 0.40–0.60 per SMS ([Celcom comparison](https://celcomafrica.com/blog/?p=3127)); a branded sender ID is a one-off fee of about KES 8,700 ([sent.dm](https://www.sent.dm/resources/kenya-sms-pricing)) |
| [Smile ID](https://usesmileid.com/countries/kenya) | Selfie liveness for the Verified badge; ID check against Kenyan government records | Per check; ask Smile ID for a quote |
| Sightengine | Automatic nudity and explicit-image check on every uploaded photo | Per image, free starter tier (approximate) |
| Claude API (Haiku) | Second-pass check on flagged bios and messages for selling or scams | Per request, cents per thousand checks (approximate) |
| Google Identity | “Continue with Google” sign-in | Free |
| Web Push (VAPID, `web-push` library) | Push notifications to the installed app | Free |
| Resend | Email receipts and account emails | Free tier, then monthly plan |
| Cloudflare | DNS, firewall, Turnstile bot check on sign-up | Free plan at launch |
| Upstash Redis | Rate limits | Free tier, then per request |
| Sentry | Error tracking in browser and server | Free tier |
| PostHog | Product analytics, funnels, feature flags | Free tier, then per event |

All API keys live in environment variables on Vercel and Supabase, never in the code.

## Hosting, environments and data protection

Building starts and stays local: the site runs in development mode on your PC (localhost:3000) until the brand name and domain are final. Staging and production are added after that, each with its own Supabase project and keys, so tests never touch real members.

| Environment | Where | Payments | Who uses it |
| --- | --- | --- | --- |
| Local | Your PC in VS Code, Supabase CLI running locally | KES 1 test payments | You and Claude Code while building |
| Staging | Vercel preview at staging.nginyo domain, separate Supabase project | KES 1 test payments | Testers before each release |
| Production | Vercel production + Supabase Pro, custom .co.ke domain behind Cloudflare | Live M-Pesa | Members |

**Data protection**

- The database sits in the closest Supabase region to Kenya, with Vercel server functions in the same region to keep it fast.
- Hosting outside Kenya is a cross-border transfer under the Data Protection Act, 2019. Sensitive data such as orientation needs explicit member consent at sign-up, and the privacy policy must name where data is stored. A Kenyan lawyer should confirm this.
- Daily backups with point-in-time recovery on Supabase Pro; photos and ID images in private buckets only.
- Row-level security on every table, so a member can only ever read what they are allowed to see.

## Development tools

You build in VS Code with Claude Code in the terminal. Git and GitHub keep every change, and every push to GitHub gets an automatic preview link on Vercel.

| Tool | Purpose |
| --- | --- |
| VS Code | Editor, with the Tailwind CSS, ESLint, Prettier and Supabase extensions |
| Claude Code | Writes and changes the code from the terminal, following these seven documents |
| Node.js (current LTS) + pnpm | Runs the project and installs packages |
| Git + GitHub (private repo) | Version history, branches, pull requests |
| Supabase CLI + Docker Desktop | Local database, migrations and generated TypeScript types |
| ESLint + Prettier | Consistent, error-checked code |
| Vitest | Unit tests for pricing, plan expiry, moderation rules |
| Playwright | End-to-end tests on a phone-sized screen: sign-up, like, match, chat, pay |
| GitHub Actions | Runs lint, type checks and tests on every push |
| ngrok or Cloudflare Tunnel | Lets PayHero and Africa’s Talking reach your local machine while testing webhooks |

## Accounts and keys to set up

Open these accounts before development starts. Payments and ID checks take the longest to approve, so start them first.

- [ ] Register the business name or company, and get its KRA PIN (needed by PayHero, Smile ID and the SMS sender ID)
- [ ] M-Pesa Till or Paybill for the business, linked to a PayHero account; confirm in writing that a dating app is accepted
- [ ] IntaSend account as backup, with the same question
- [ ] Smile ID account and price quote for selfie and ID checks
- [ ] Africa’s Talking account, plus a sender ID application (3–14 business days)
- [ ] Domain (later, once the name is final): .co.ke and .com, then point DNS to Cloudflare
- [ ] GitHub private repository
- [ ] Vercel account linked to GitHub
- [ ] Supabase CLI and Docker for the local database now; staging and production projects later
- [ ] Google Cloud project for “Continue with Google”
- [ ] Sightengine, Resend, Upstash, Sentry and PostHog free accounts
- [ ] Anthropic API key for the moderation check
- [ ] Registration with the Office of the Data Protection Commissioner

## Sources

- [Next.js 16.5 release notes](https://nextjs.org/blog/next-16-5.md)
- [Paystack: supported businesses](https://support.paystack.com/en/articles/2129730)
- [Paystack: ineligible businesses](https://support.paystack.com/en/articles/2127042)
- [Paystack: M-Pesa in Kenya](https://paystack.com/docs/v2/ke/payments/channels/mpesa)
- [Paystack: compliance requirements for Kenya](https://support.paystack.com/hc/en-us/articles/9741984436252)
- [IntaSend: restricted businesses](https://support.intasend.com/portal/en/kb/articles/restricted-businesses)
- [PayHero developer docs](https://docs.payhero.co.ke)
- [Smile ID: Kenya coverage](https://usesmileid.com/countries/kenya)
- [Celcom Africa: bulk SMS providers and prices 2026](https://celcomafrica.com/blog/?p=3127)
- [sent.dm: Kenya SMS pricing and sender ID fee](https://www.sent.dm/resources/kenya-sms-pricing)
