# Nginyo Kenya

Nginyo is a mobile-first dating web app (PWA) for verified Kenyan adults (18+) in Nairobi, Mombasa
and Kisumu, with Premium paid by M-Pesa. Everything runs locally on `localhost` until the brand name
and domain are final.

- Planning documents: [`docs/`](docs/) (start with [`docs/01-prd.md`](docs/01-prd.md))
- Design: [`design/style-preview.html`](design/style-preview.html) (open it in a browser), also the
  [live style preview](https://claude.ai/artifact/LVmfAx6rophJ4CUnU3cRP1)
- Decisions: [`docs/decisions.md`](docs/decisions.md) · Changes: [`CHANGELOG.md`](CHANGELOG.md)

## Requirements

- Node.js (current LTS) and pnpm
- Docker Desktop (needs WSL 2 on Windows), running before you start Supabase
- Supabase CLI: installed with the project as a dev dependency, so run it as `pnpm supabase …`
- Git

## First run

```bash
git clone <repo-url> nginyo && cd nginyo
pnpm install
cp .env.example .env.local         # then fill in the Supabase values below
pnpm supabase start                 # starts the local database (first run downloads images)
pnpm supabase db reset              # applies migrations and loads supabase/seed.sql
pnpm supabase status -o env         # shows the local URL and anon key for .env.local
pnpm dev                            # http://localhost:3000
```

In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` to the local API URL (`http://127.0.0.1:54321`) and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` to the local anon key from `supabase status`. Never commit
`.env.local`, and never paste real keys into chats or issues.

## Test accounts

There are no member, moderator or owner accounts yet: sign-up arrives in Phase 1 and staff roles in
Phase 6. When they exist, the seeded logins are listed here. SMS codes in development will go through
the Africa's Talking sandbox, which shows them in its phone simulator.

## Scripts

| Command                              | What it does                                                      |
| ------------------------------------ | ----------------------------------------------------------------- |
| `pnpm dev`                           | Development server on localhost:3000 (Turbopack)                  |
| `pnpm build`                         | Production build, then builds the service worker (`public/sw.js`) |
| `pnpm start`                         | Serves the production build                                       |
| `pnpm lint`                          | ESLint                                                            |
| `pnpm typecheck`                     | Generates route types, then TypeScript with no output             |
| `pnpm test`                          | Vitest unit tests (`tests/unit`)                                  |
| `pnpm test:e2e`                      | Playwright at 360 × 800 (`tests/e2e`); starts `pnpm dev` itself   |
| `pnpm format`                        | Prettier                                                          |
| `pnpm supabase start`                | Starts local Supabase in Docker                                   |
| `pnpm supabase stop`                 | Stops it                                                          |
| `pnpm supabase db reset`             | Rebuilds the local database from migrations and the seed          |
| `pnpm supabase test db`              | pgTAP tests in `supabase/tests` (row-level security)              |
| `pnpm supabase migration new <name>` | New empty migration                                               |

First time with Playwright: `pnpm exec playwright install chromium`.

## Testing payments and webhooks locally

Arrives with Phase 5. The plan: start a tunnel (`ngrok http 3000` or Cloudflare Tunnel), set
`PAYHERO_CALLBACK_URL` in `.env.local` to `https://<tunnel>/api/payhero/callback`, then make a
KES 1 test payment and watch Premium start only after the callback.

## Project rules

Read [`CLAUDE.md`](CLAUDE.md). The non-negotiables:

- No feature may let anyone advertise, sell or buy sex.
- Adults only; never weaken the age or verification checks.
- Row-level security on every table from the migration that creates it, with pgTAP tests.
- Secrets only in environment variables.
- Premium starts only after a confirmed PayHero callback or status check.
- Only the design tokens and fonts from `docs/05-ui-design.md`; all copy in `messages/en.json`.
