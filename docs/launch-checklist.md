# Nginyo Kenya: launch checklist

Every launch criterion in docs/03, with its proof. “Local” means it is proved on this computer by an automated test, and still has to be tried on the staging site with real accounts.

| Criterion | Proof | State |
| --- | --- | --- |
| From Google to a selfie, and from approval to a first chat, each in under 5 minutes on a budget Android | `tests/e2e/journey.spec.ts` does every step. Time it by hand on a real phone | Local |
| Under-18 dates blocked, suspended accounts stay out | `signup.spec.ts`, `admin.spec.ts`, `google_only.test.sql` | Local |
| Nobody meets anybody before approval, and selfies are deleted | `verify.spec.ts`, `admin.spec.ts`, `google_only.test.sql` | Local |
| Explicit photos refused; prices and numbers flagged | `signup.spec.ts`, `chat.spec.ts`, `chat_safety.test.sql`. Try Sightengine with its real key | Local |
| KES 1 starts Premium, a cancelled payment doesn't | `premium.spec.ts` with a stand-in for PayHero. **A real KES 1 payment has not been made** | Local |
| Changing a price needs no release | `admin.spec.ts` | Local |
| Reminders 3 days and 1 day before, and Premium ends on time | `premium-notices.test.ts`, `premium.test.sql`, `premium.spec.ts` | Local |
| Block, report, unmatch and delete work | `chat.spec.ts`, `settings.spec.ts` | Local |
| No member can read another's private data | `access.test.sql` checks every table, function and bucket | Local |
| Phone-sized tests pass | `pnpm test:e2e` | Local |
| Main content in under 2.5 s | `pnpm check:build`: 1.0 to 1.3 s on a simulated budget Android, slow 4G, with the server on the same computer. Repeat against staging | Local |
| Terms, privacy and rules reviewed by a lawyer; ODPC registration | `/terms` and `/privacy` are drafts with gaps in [square brackets] | **To do, by you** |
| PayHero accepts a dating app, in writing | Their answer, kept with the business papers | **To do, by you** |
| 300 early members in three cities | `/admin` overview | **To do, by you** |

## Before the private beta

You need: a name and domain, a registered business with a KRA PIN, a support address and a privacy address.

1. **Supabase:** create a project. Log in to it with `pnpm supabase login`, connect it with `pnpm supabase link`, and apply the database with `pnpm supabase db push`. In the dashboard, switch on Google with the same keys, switch off email and phone, switch on authenticator codes (TOTP), and add `https://<domain>/auth/callback` to the redirect addresses.
2. **Google Cloud:** add the redirect address `https://<project>.supabase.co/auth/v1/callback`, then publish the app. Until it is published, only the test users you listed can log in.
3. **Upstash:** create a Redis database. Without it, uploads and payments are refused.
4. **Sightengine:** real keys. Without them, every photo waits for a person.
5. **Sentry:** create a project and copy its DSN. Errors arrive without personal details.
6. **Vercel:** import the repository and set everything in `.env.example`. The free plan forbids business use and hourly jobs, so this needs the Pro plan.
7. **Yourself:** log in once, then run `pnpm staff:owner` against the new project. Add a second owner, so a possible minor never waits for one person.
8. **Invite code:** set it in `/admin/plans` before you share the link. Until you do, anyone can join.
9. **Uptime:** point a free monitor at `https://<domain>/api/health`, every 5 minutes.
10. **Backups:** run `pnpm backup` once and restore it into the staging project (docs/runbooks.md).
11. **Real phones:** a budget Android and an iPhone: join, selfie, notifications, install, KES 1 payment and a cancelled one.
12. Replace `[support email]`, `[privacy email]` and the other gaps in `messages/en.json`.
