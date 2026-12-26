# Nginyo Kenya

Nginyo is a mobile-first dating web app (PWA) for verified Kenyan adults (18+) in Nairobi, Mombasa
and Kisumu, with Premium paid by M-Pesa. Everything runs locally on `localhost` until the brand name
and domain are final.

- Planning documents: [`docs/`](docs/) (start with [`docs/01-prd.md`](docs/01-prd.md))
- Design: [`design/style-preview.html`](design/style-preview.html) (open it in a browser), also the
  [live style preview](https://claude.ai/artifact/LVmfAx6rophJ4CUnU3cRP1)
- Launching: [`docs/launch-checklist.md`](docs/launch-checklist.md) · When something breaks: [`docs/runbooks.md`](docs/runbooks.md)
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
pnpm env:local                      # creates .env.local with local secrets
pnpm supabase start                 # starts the local database (first run downloads images)
pnpm env:local                      # adds the local Supabase URL and keys
pnpm dev                            # http://localhost:3000
```

`pnpm env:local` only fills blanks and never prints a value. Add your own
keys to `.env.local` (Google, Sightengine and so on), run `pnpm env:local` again, then restart
Supabase. Never commit `.env.local`, and never paste real keys into chats or issues.

Without outside accounts almost everything still works locally: test logins need no Google keys, and
photos and payments use stand-ins (see below).

## Test accounts

`pnpm login:test 1` prints a link that logs you in as made-up person 1, without Google, while
`pnpm dev` is running. Use other numbers for more people, each in their own browser or private
window. It works only with the local database, and the page behind it doesn't exist in production.

**Google login:** the only way in for real members. The button shows once `GOOGLE_CLIENT_ID` is set.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project. Under Google
   Auth Platform, fill in the branding, choose "External", and add your own Gmail as a test user.
2. Create an OAuth client of type "Web application" with the authorised redirect address
   `http://127.0.0.1:54321/auth/v1/callback`.
3. Put its ID and secret in `.env.local` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. Run `pnpm env:local`, then `pnpm supabase stop` and `pnpm supabase start`, and restart
   `pnpm dev`. Open the site as `http://localhost:3000`, not 127.0.0.1.

Automated tests never contact Google.

**Photos without Sightengine:** in development a stand-in checks photos by their main colour: mostly
red is refused as explicit, mostly blue is refused as having no face, mostly green waits for a
moderator, anything else is approved. With `SIGHTENGINE_API_USER` and `SIGHTENGINE_API_SECRET` set,
the real check runs. In production without them, every photo waits for a moderator.

**Selfie checks** are done by staff at `/admin/selfies`. Until you approve a member there, they see
nobody and nobody sees them. The pictures are deleted as soon as you decide.

**Erasing deleted accounts** runs daily in production (Vercel Cron). Locally, call it yourself:
`curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/erase-accounts`.

**People in Discover:** `pnpm seed:members` adds 30 made-up members with drawn photos to the local
database (all approved, no login). To see a match, sign up,
then run `pnpm seed:members test-1@example.com` with your address: everyone who fits likes you, so liking them back
is a match. It refuses any database that isn't on this computer.

**Rate limits** use Upstash Redis when it is set up, or memory in development. Under `pnpm start`
(production mode) without Upstash, sign-up and uploads are refused on purpose.

**Staff dashboard:** make yourself the first owner with
`pnpm staff:owner name@gmail.com "Full Name"`, after logging in once with that address (for a test
login, `test-1@example.com`). Then open `/admin` and set up an authenticator app. Add others at
`/admin/team`, after each has logged in once. What moderators should do is in `docs/moderation.md`.

## Scripts

| Command                              | What it does                                                         |
| ------------------------------------ | -------------------------------------------------------------------- |
| `pnpm dev`                           | Development server on localhost:3000 (Turbopack)                     |
| `pnpm build`                         | Production build, then builds the service worker (`public/sw.js`)    |
| `pnpm start`                         | Serves the production build                                          |
| `pnpm lint`                          | ESLint                                                               |
| `pnpm typecheck`                     | Generates route types, then TypeScript with no output                |
| `pnpm test`                          | Vitest unit tests (`tests/unit`)                                     |
| `pnpm test:e2e`                      | Playwright at 360 × 800 (`tests/e2e`); uses `pnpm dev` if running    |
| `pnpm format`                        | Prettier                                                             |
| `pnpm env:local`                     | Fills in `.env.local` with local secrets and Supabase keys           |
| `pnpm seed:members`                  | Adds made-up members to the local database                           |
| `pnpm staff:owner <email> <name>`    | Makes the first owner of the staff dashboard (once per environment)  |
| `pnpm login:test <n>`                | Prints a link that logs in made-up person n, locally only            |
| `pnpm check:build`                   | Checks and times the production build (after `pnpm build`)           |
| `pnpm backup`                        | Saves an encrypted copy of the database and photos                   |
| `pnpm db:types`                      | Regenerates `lib/supabase/database.types.ts` from the local database |
| `pnpm supabase start`                | Starts local Supabase in Docker                                      |
| `pnpm supabase stop`                 | Stops it                                                             |
| `pnpm supabase db reset`             | Rebuilds the local database from migrations and the seed             |
| `pnpm supabase test db`              | pgTAP tests in `supabase/tests` (row-level security)                 |
| `pnpm supabase migration new <name>` | New empty migration                                                  |

First time with Playwright: `pnpm exec playwright install chromium`.

## Testing payments and webhooks locally

Without PayHero keys, a local stand-in is used and no money moves. The number you "pay" from decides
the outcome: **0700 000 901** cancels, **902** has too little money, **903** never answers, **904** is
refused, and any other Kenyan number pays after about 5 seconds.

For a real KES 1 payment:

1. Fill in `PAYHERO_API_USERNAME`, `PAYHERO_API_PASSWORD` and `PAYHERO_CHANNEL_ID` in `.env.local`.
2. Start a tunnel (`ngrok http 3000` or Cloudflare Tunnel) and set `PAYHERO_CALLBACK_URL` to
   `https://<tunnel>/api/payhero/callback`.
3. At `/admin/plans`, set the price of one plan to 1, then restart `pnpm dev` and pay at `/premium`.
4. Pay once and cancel once: only the paid one may start Premium. Put the price back.

The hourly job (`/api/cron/premium`) checks payments whose callback never came, sends
reminders and deletes decided selfies.
Locally, call it with `Authorization: Bearer <CRON_SECRET>`. Hourly jobs need a paid Vercel plan.

## Project rules

Read [`CLAUDE.md`](CLAUDE.md). The non-negotiables:

- No feature may let anyone advertise, sell or buy sex.
- Adults only; never weaken the age or verification checks.
- Row-level security on every table from the migration that creates it, with pgTAP tests.
- Secrets only in environment variables.
- Premium starts only after a confirmed PayHero callback or status check.
- Only the design tokens and fonts from `docs/05-ui-design.md`; all copy in `messages/en.json`.
