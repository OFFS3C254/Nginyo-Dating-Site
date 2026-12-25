# Decisions

One entry per hard-to-reverse choice, newest first.

## 2026-12-25: Discovery works both ways
Decision: a member sees someone only if each fits the other's "Show me" and age range (public.open_to_meet). A like is checked against the other person's choices again when it is sent. County and verified only are the viewer's own filters and don't work both ways.
Why: fewer unwanted likes, which matters most for women's safety and comfort.
Consequence: each member sees fewer people than with one-way filters. Blocking (Phase 4) is added in the same function.

## 2026-12-25: Self-described genders are shown under "Non-binary people and other genders"
Decision: "Show me" has one choice covering non-binary members and members who described their own gender.
Why: without it, members who described their own gender would never appear to anyone.
Consequence: people who had already chosen "Non-binary people" now see both.

## 2026-12-25: Likes received are a count, never a blurred photo
Decision: free members are sent only the number of people who like them. The blurred tiles are drawings. Someone the member passed still counts.
Why: a blurred photo can be un-blurred or its link opened, and a number that dropped after a pass would show who it was.
Consequence: the list for Premium (Phase 5) needs its own server check that Premium is active.

## 2026-12-19: Selfie compared with the main photo by Smile ID
Decision: the selfie check uses Smile ID SmartSelfie Compare: a live selfie (with Smile ID's liveness steps) compared with the member's first approved photo. The member gives a surname for the check, which goes to Smile ID only and isn't stored, and ticks a biometric consent, recorded in `consents`.
Why: it stops people verifying with someone else's face, which a liveness-only check can't. Smile ID requires a surname.
Consequence: Nginyo never stores selfies, but Smile ID does: their sample consent shows about 5 years in Ireland, and their docs show no way to delete images. Before launch, agree retention and deletion with Smile ID, and say so in the privacy policy. The privacy policy must be online at NEXT_PUBLIC_SITE_URL/privacy, because Smile ID is sent that link.

## 2026-12-19: Verification results only from Smile ID's status API
Decision: a result is saved only after our server asks Smile ID for the job's status. A callback only prompts that check. The callback's signature covers a timestamp, not the body, so the body is never trusted for the result.
Why: the Verified seal must never depend on what a browser or a forged callback says, the same rule as for payments.
Consequence: results arrive by polling while the member waits, on their next visit to /verify, or by callback once the site has a public https address.

## 2026-12-19: Deleted accounts kept hidden for 30 days, then erased
Decision: deleting an account (confirmed by SMS code) hides it at once and ends every session. A daily job erases it after 30 days: photos, then the login, which removes every row that belongs to it. Logging in within 30 days offers a restore. The number of a suspended or banned member is kept as a keyed hash so they can't rejoin.
Why: members who change their mind can come back, and moderators keep evidence for open reports for a while, within docs/04's "within 30 days".
Consequence: the job runs on Vercel Cron (vercel.json) with CRON_SECRET. Payment records will need to survive erasure (Phase 5), so they must not cascade from the login.

## 2026-12-18: Only the server writes member data
Decision: members can read their own rows through the API but never write them. The server checks the session, then calls database functions with the service role (save_basics, add_photo, finish_onboarding and others).
Why: the age check, the photo check and the status rules then can't be skipped by calling Supabase directly from a browser.
Consequence: every new member action is a server action plus a database function, with pgTAP tests showing members can't write the table themselves.

## 2026-12-18: Date of birth in its own table
Decision: date of birth lives in `profile_private`, not in `profiles`.
Why: row-level security protects whole rows. When other members can read profiles (Phase 3), they must never be able to read the date of birth.
Consequence: others will see an age worked out by the server, never the date. The database refuses under-18 dates and any change to a stored date.

## 2026-12-18: Under-18 sign-ups leave no account
Decision: when someone gives an under-18 date of birth, their login is deleted at once. Only a keyed hash of their phone number is kept, with the date they turn 18, and that number can't sign up again before then.
Why: we shouldn't hold a minor's data, but the same phone shouldn't be able to try again with another date.
Consequence: a block is only checked after the SMS code is confirmed, so it is never revealed to someone who doesn't hold the phone. The hash key is PHONE_HASH_SECRET; changing it forgets every block.

## 2026-12-18: Sign-up open in three counties
Decision: only Nairobi, Mombasa and Kisumu counties can be chosen at sign-up. Counties and their areas live in the `counties` and `towns` tables.
Why: a member in an area with nobody nearby has a poor first experience.
Consequence: opening another county is a data change (`is_open` and its towns), not a code release.

## 2026-12-18: Phone sign-in only, codes by our own SMS hook
Decision: email sign-in is switched off. Supabase Auth sends codes through the send-sms Edge Function, which uses Africa's Talking. The Turnstile bot check is enforced by Supabase Auth itself.
Why: Nginyo identifies people by phone; email would skip the SMS check. Checking the bot token in Supabase means calling the Auth API directly doesn't skip it.
Consequence: hosted projects need the Send SMS hook, captcha and SMS code expiry (10 minutes) set in the dashboard to match supabase/config.jsonc, and IP forwarding (Sb-Forwarded-For with a secret key) so Supabase rate limits see members' addresses, not the server's.

## 2026-12-17: Jacaranda and Flame design
Decision: the app uses the Jacaranda and Flame look from docs/05-ui-design.md: nine colour tokens, Familjen Grotesk and Atkinson Hyperlegible Next, dark mode from the phone's setting.
Why: it feels Kenyan and calm, keeps flame red for moments between people, and stays light on budget Android phones.
Consequence: screens use only the tokens in app/globals.css; no new colours, no gradients except the photo scrim, no emoji.

## 2026-12-17: Local development until the name and domain are final
Decision: everything runs on localhost with a local Supabase until the brand name and domain are confirmed.
Why: the working name may change, and staging and production need the final domain.
Consequence: no staging or production environments yet; Vercel, Cloudflare and hosted Supabase projects are set up later.

## 2026-12-17: Manual M-Pesa renewal
Decision: Premium plans never renew automatically. Members get reminders 3 days and 1 day before expiry and pay again.
Why: M-Pesa STK push needs the member to approve each payment; there is no card-style recurring charge.
Consequence: a scheduled job sends reminders and ends expired plans; renewing early starts the new plan when the current one ends.

## 2026-12-17: Prices set by admins
Decision: plan prices and lengths, free daily likes and reminder days live in the database (plans, app_settings) and are changed by admins.
Why: prices will be adjusted as real data comes in, without a code release.
Consequence: nothing hard-codes a price; a new price applies from the next purchase.

## 2026-12-17: PayHero for M-Pesa payments
Decision: PayHero is the payment gateway; IntaSend is the backup.
Why: STK push to our own Till or Paybill through one API.
Consequence: payments go through lib/payments so the gateway can change. PayHero must confirm in writing that it accepts a dating app before payments go live.

## 2026-12-17: Three launch cities together
Decision: launch in Nairobi, Mombasa and Kisumu at the same time.
Why: a wider first audience, and members travel between these cities.
Consequence: early members must be recruited in all three cities before opening so no area feels empty.
