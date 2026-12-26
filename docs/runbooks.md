# Nginyo Kenya: runbooks

What to do when something breaks, and how to do the jobs that must not go wrong. The commands run on your computer, in the project folder.

## Every day

1. Clear `/admin/selfies` and the queue. New members wait on you.
2. The owner looks for possible minors first: only the owner can decide about them.
3. Open Sentry and read anything new.

## Backups

Free Supabase projects have no backups, and they pause after a week without use. Until you pay for a plan that has them, make one every day, and always before a release that changes the database.

1. Once: in `.env.local`, set `BACKUP_PASSWORD` (12 characters or more), `BACKUP_DB_URL` (Supabase dashboard, Connect, the session pooler address), `BACKUP_SUPABASE_URL` and `BACKUP_SERVICE_ROLE_KEY`. Keep the password in a password manager, not beside the backups.
2. Start Docker Desktop and run `pnpm backup`. It saves one encrypted file in `backups/`, with the database, the logins and the photos. Selfies are left out on purpose.
3. Copy the file to another place, such as an external drive.
4. Delete files older than 30 days. A deleted account must not live on in backups for longer than the privacy policy says.

### Restoring

Never restore over a project that still works. Restore into a new one, check it, then switch.

1. Create a new Supabase project in the same region, and set it up like the old one (Google login, email and phone login off, authenticator codes on).
2. `pnpm backup open <file>` unpacks into `backups/open`.
3. Run `schema.sql`, then `data.sql`, with the new project's address: `psql "<address>" -f backups/open/schema.sql`, then `psql "<address>" -c "set session_replication_role = replica" -f backups/open/data.sql`.
4. Upload the folder `backups/open/photos` to the `photos` bucket, keeping the folder names.
5. Compare the number of logins, profiles and payments with the old project, then change the Supabase settings in Vercel and deploy again.
6. In PayHero, look for payments made since the backup and match them in `/admin/payments`.
7. Erase accounts again that were deleted after the backup, and delete `backups/open`.

Tested on 26 December 2026 with the local database: every login, profile and photo came back. Test it once with the staging project before launch.

## Rolling back a release

1. In Vercel, open Deployments, choose the last one that worked, and pick Instant Rollback. It takes seconds.
2. The database does not roll back with it. Migrations only add things where possible, so the older app usually keeps working. If it doesn't, write a new migration that undoes the change. Never edit one that has already run.
3. Write down what happened, and add a test that would have caught it.

## When something goes wrong

| What | How you notice | First steps |
| --- | --- | --- |
| Site down | The uptime monitor on `/api/health` | 1. Look at the Vercel and Supabase status pages. 2. If `/api/health` says 503, the database can't be reached: open Supabase and check that the project isn't paused. 3. If it began after a release, roll back. 4. Post a short note on social media. |
| Nobody can log in | “Google sign-in didn’t work” | 1. In Google Cloud, check that the OAuth client exists and the app is published. 2. In Supabase, check the Google keys and the redirect addresses. 3. Try it yourself in Chrome. |
| Paid, but no Premium | A member writes | 1. Find the payment by M-Pesa code or number in `/admin/payments`. 2. Press the PayHero check. 3. If the money is in the M-Pesa statement but PayHero has nothing, match the code by hand. |
| Payments fail for everyone | Many failed payments in a row | 1. Look at PayHero's status and your balance there. 2. Check that `PAYHERO_CALLBACK_URL` is still the real address. 3. Switch the plans off in `/admin/plans` until it works. |
| Uploads and payments refused | “Try again later” everywhere | Upstash can't be reached, and Nginyo refuses rather than run without limits. Check Upstash's status and its two settings in Vercel. |
| Selfies pile up | The queue is older than a day | Get every moderator on it, oldest first. Never approve without looking. |
| Hourly or daily jobs stopped | Sentry, or no reminders | In Vercel, open Cron Jobs and read the last runs. Both jobs can be run again safely. |
| Possible minor | A report, or your own eyes | 1. Suspend as a possible minor. 2. Don't delete anything. 3. The owner decides within 24 hours. |
| Leaked key or data | Sentry, a strange login, a key seen in public | 1. Replace the key where it was made, then in Vercel, and deploy. 2. Find out what was exposed. 3. Tell the Data Protection Commissioner within 72 hours, and the members concerned, with the lawyer's advice. |

## Replacing a secret

| Secret | What happens when you change it |
| --- | --- |
| `HASH_SECRET` | Every block on banned and under-18 Google accounts is forgotten. Only change it if it leaked. |
| `CRON_SECRET` | Nothing, once Vercel is redeployed |
| `SUPABASE_SERVICE_ROLE_KEY` | The app stops until the new one is in Vercel |
| `GOOGLE_CLIENT_SECRET` | Change it in Supabase at the same moment |
| VAPID keys | Every member has to turn notifications on again |

## Opening to everyone

1. Tick everything in `docs/launch-checklist.md`.
2. In `/admin/plans`, empty the invite code and save.
3. Watch the selfie queue: it is the first thing that will fall behind.
