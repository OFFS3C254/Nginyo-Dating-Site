# Decisions

One entry per hard-to-reverse choice, newest first.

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
