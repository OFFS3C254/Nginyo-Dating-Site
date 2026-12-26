# Decisions

One entry per hard-to-reverse choice, newest first.

## 2026-12-26: Our own small error reporter instead of Sentry's package
Decision: errors go to Sentry through about 80 lines in `lib/monitoring`. Only the kind of error, a cleaned message, the stack and the route's pattern are sent.
Why: Sentry's own package adds weight to every page and collects addresses, IPs and clicks unless each is switched off. Here nothing personal can be sent by forgetting a setting.
Consequence: no session replays, breadcrumbs or source maps, so stacks from the browser are harder to read. PostHog and Resend are left out for now for the same reason: less data to look after.

## 2026-12-26: Content policy allows inline scripts
Decision: the browser may load scripts, pictures and data only from Nginyo and its database, but inline scripts are allowed.
Why: Next.js puts inline scripts in pages, and a one-time code for each would mean building every page on every visit, which is slower on budget phones.
Consequence: the policy limits what injected code could load or send, but doesn't block it. React escapes what members write, and `dangerouslySetInnerHTML` must never be used with it.

## 2026-12-26: Invite code for the private beta
Decision: while an invite code is set in `/admin/plans`, the database refuses a new profile without it. Emptying it opens Nginyo to everyone.
Why: a small group first, without a separate list of allowed people to keep.
Consequence: anyone who has the code can pass it on. Change it if it spreads; people who already joined aren't affected.

## 2026-12-26: Google login only, and staff approve every member
Decision: members log in with Google and nothing else. SMS codes, Africa's Talking and Turnstile are gone. Until staff approve a member's selfie, that member isn't shown to anyone and can't like, message or pay. Bans and under-18 blocks go by keyed hashes of the Google account ID and its address. This replaces the phone sign-in decision of 2026-12-18 and the Google decision below.
Why: there is no money for SMS. Approval by a person is what makes up for losing the phone check.
Consequence: weaker than the phone check at keeping banned people out, because a new Gmail address is free. Only staff remembering a face, and reports, catch them. Supabase Auth stores the name, email and photo address that Google sends; the app uses only the email, and the privacy policy must say so. Unused logins with no profile are erased after a week. Existing logins made by phone can't log in any more. Google refuses to open inside other apps' browsers, such as Instagram's, so links there must be opened in Chrome or Safari. If Google closes a member's account, they can't get back in.

## 2026-12-26: Staff compare selfies, which are deleted after the decision
Decision: Smile ID is replaced by staff. The member takes two live pictures, face and then a hand sign chosen by the server. They wait in a private bucket that only the server reads, staff see them through ten-minute links, and they are deleted as soon as staff approve or refuse. An hourly job retries any deletion that failed.
Why: free, and faces are kept for the shortest time that works.
Consequence: a determined person can fool it more easily than Smile ID, since a browser camera can be faked. Someone must clear the queue daily or new members can't use Nginyo. Nothing is left to look at if a decision is questioned later. Members can change photos after approval. The biometric consent wording changed, with a new version.

## 2026-12-26: No SMS at all
Decision: receipts and Premium reminders are notices in the app and push notifications. M-Pesa sends its own SMS for each payment.
Why: cost.
Consequence: a member who never opens the app and has push off gets no reminder before Premium ends.

## 2026-12-26: Google sign-in, with a phone number confirmed once (replaced the same day)
Decision: members can continue with Google, moved from release 1.1 to the MVP. Before anything else, someone new confirms a Kenyan phone number by SMS. The database refuses a member without one. This replaces the phone-only part of the 2026-12-18 decision.
Why: Google saves members waiting for an SMS and saves us its cost at each login. But bans and under-18 blocks go by phone number, and a new Gmail address takes minutes to make.
Consequence: joining still costs one SMS. Google sends us a name, email and photo address with each login; Supabase Auth stores them, the app uses only the email, to show the member which account is connected, and the privacy policy must say so. Google logins without a phone are erased after a day. Hosted projects need the Google provider, manual linking and the /auth/callback address set to match supabase/config.jsonc. The button is decided when the site is built, so rebuild after adding or removing the Google keys.

## 2026-12-26: Owners and admins can give Premium by hand
Decision: an owner or admin can add days of Premium, always with a reason. These grants sit in their own table, apart from payments. A payment for which PayHero gave no reference can be confirmed from the M-Pesa statement by its code; any other payment still needs PayHero's own answer.
Why: docs/03 promises it, and members who paid during an outage need a remedy.
Consequence: this is the one exception to "Premium starts only after a confirmed PayHero callback or status check". A member's own word still never starts it, nobody can give it to themselves, and every grant is in the audit log.

## 2026-12-26: Bans block the login, not the device
Decision: a ban closes the account and blocks its login (first its phone number, now its Google account). We don't try to recognise devices.
Why: browsers give no reliable device ID, and tracking devices would mean collecting more personal data.
Consequence: a banned person with a new login can try again; the selfie check and reports are what catch them.

## 2026-12-26: Only the owner decides about a possible minor
Decision: an account suspended as possibly under 18 stays suspended with no end date until the owner gives it back or bans it. Admins and moderators can suspend for it, but not undo it.
Why: a wrong decision here does the most harm.
Consequence: the owner has to check the queue every day. If the owner is away, a second owner must be added first.

## 2026-12-26: Staff log in with Google and an authenticator app
Decision: every staff login needs their Google login and a code from an authenticator app (Supabase MFA). Every page, action and database function checks the role again.
Why: someone who gets into a Google account must not reach members' records.
Consequence: the first set-up trusts the Google login alone, so staff should do it as soon as they are added. The owner can reset a lost authenticator. Hosted projects need TOTP switched on.

## 2026-12-25: Only PayHero's status lookup starts Premium
Decision: PayHero's callback only prompts the server to ask PayHero for the payment's status. Premium starts from that answer, once per M-Pesa receipt.
Why: the documented callbacks carry no signature, so anyone could send a fake one.
Consequence: if PayHero's lookup is down, Premium starts late rather than wrongly. A payment request that got no clear answer from PayHero has no reference to look up, so it must be settled by a person from the M-Pesa code (Phase 6).

## 2026-12-25: Payment records outlive accounts
Decision: erasing an account removes the member from their payment records but keeps the records, with the paying phone number and the M-Pesa code.
Why: Kenyan tax and accounting law requires payment records.
Consequence: the privacy policy must say so, and the lawyer should confirm how long to keep them and whether the phone number may stay.

## 2026-12-25: Read receipts are free for everyone
Decision: every member sees "Read" under their messages. It is not a Premium feature.
Why: the product owner chose to keep it free.
Consequence: Premium must not advertise read receipts.

## 2026-12-25: Copies of reported and flagged messages kept for 90 days after a case closes
Decision: a report keeps a copy of the last 50 messages between the two members, and a flagged message is copied too. The copies outlive the chat and the accounts, and are erased 90 days after a moderator closes the case.
Why: unmatching or deleting an account must not wipe the evidence.
Consequence: the privacy policy must say so, and the lawyer should confirm the period before launch. Messages in a closed chat are hidden from both members at once, but the rows stay until one of the accounts is erased; the privacy policy must cover that too.

## 2026-12-25: An under-18 report from a match suspends at once
Decision: when someone a member matched with reports them as possibly under 18, the account is suspended until a moderator decides. Other under-18 reports go to the top of the queue.
Why: a possible minor must not stay visible while a report waits; requiring a match makes the rule hard to abuse.
Consequence: moderators must answer these first, and the reporter isn't told about the suspension.

## 2026-12-25: Live signals and notifications carry no content
Decision: Supabase Realtime sends each member only "something changed in this chat" on a private channel; the app then reads messages through row-level security. Push notifications say "You have a new message", without a name or text.
Why: one access rule protects every message, and phones are often shared.
Consequence: one extra small request for each live message.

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

## 2026-12-19: Selfie compared with the main photo by Smile ID (replaced 2026-12-26)
Decision: the selfie check uses Smile ID SmartSelfie Compare: a live selfie (with Smile ID's liveness steps) compared with the member's first approved photo. The member gives a surname for the check, which goes to Smile ID only and isn't stored, and ticks a biometric consent, recorded in `consents`.
Why: it stops people verifying with someone else's face, which a liveness-only check can't. Smile ID requires a surname.
Consequence: Nginyo never stores selfies, but Smile ID does: their sample consent shows about 5 years in Ireland, and their docs show no way to delete images. Before launch, agree retention and deletion with Smile ID, and say so in the privacy policy. The privacy policy must be online at NEXT_PUBLIC_SITE_URL/privacy, because Smile ID is sent that link.

## 2026-12-19: Verification results only from Smile ID's status API (replaced 2026-12-26)
Decision: a result is saved only after our server asks Smile ID for the job's status. A callback only prompts that check. The callback's signature covers a timestamp, not the body, so the body is never trusted for the result.
Why: the Verified seal must never depend on what a browser or a forged callback says, the same rule as for payments.
Consequence: results arrive by polling while the member waits, on their next visit to /verify, or by callback once the site has a public https address.

## 2026-12-19: Deleted accounts kept hidden for 30 days, then erased
Decision: deleting an account (confirmed by ticking a box) hides it at once and ends every session. A daily job erases it after 30 days: photos, then the login, which removes every row that belongs to it. Logging in within 30 days offers a restore. The login of a suspended or banned member is kept as keyed hashes so they can't rejoin.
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

## 2026-12-18: Phone sign-in only, codes by our own SMS hook (replaced 2026-12-26)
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
