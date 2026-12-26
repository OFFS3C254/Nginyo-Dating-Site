# Nginyo Kenya — Product Plan

Dec 16, 2026 · @Alex

**Document 1 of 7 — Product Requirements Document (PRD)**

## Overview

Nginyo Kenya is a mobile-first dating web app where verified Kenyan adults (18+) meet for dating, casual connections or friendship, paid for by M-Pesa subscriptions.

- **Product:** a progressive web app (PWA) that installs on any phone from the browser, with an admin dashboard behind it.
- **Vision:** the safest and best-designed place for Kenyan adults to meet each other online.
- **Positioning:** built for Kenya first: Google sign-in, M-Pesa billing, shillings pricing, county-level discovery and fast loading on mid-range Android phones.
- **Ground rule:** members meet as themselves. No one may advertise, sell or buy sexual services, and any profile that does is removed.
- **Working name:** Nginyo Kenya (final name and domain still to confirm).

## Problem and opportunity

Kenyan adults mostly date online through global apps that were not built for them, which leaves room for a local product that gets trust, payments and speed right.

- **Payments don’t fit.** Global apps price in dollars and lean on cards, while most Kenyans pay by M-Pesa.
- **Trust is low.** Fake profiles, catfishing and money scams are common, and few platforms verify that a person is real and over 18.
- **Phones and data are limited.** Heavy apps load slowly on budget Android phones and cost data bundles.
- **Local context is missing.** Discovery by county and town, Kenyan English and Swahili, and local safety advice are rarely built in.
- **Privacy is critical.** Some users, LGBTQ+ members especially, face legal and social risk if exposed, so discretion has to be part of the product.

The opportunity: a fast, verified, M-Pesa-native platform that people trust enough to pay for.

## Target users and personas

The core audience is single adults aged 21–40, launching in Nairobi, Mombasa and Kisumu at the same time, with three internal user types.

| Persona | Who they are | What they want | What stops them today |
| --- | --- | --- | --- |
| Brian, 27, Nairobi | Sales executive, mid-range Android, pays everything by M-Pesa | Casual dates and maybe something serious, fast | Fake profiles, dollar pricing, apps that drain data |
| Wanjiru, 31, Nakuru | Teacher, careful about privacy | Real, verified people in her area for a relationship | Unwanted explicit messages, fear of being seen by colleagues |
| Kevin, 24, Mombasa | Student, LGBTQ+ | Discreet ways to meet people like him | Exposure risk, no privacy controls, harassment |
| Admin / moderator | Nginyo staff | Clear queues for reports, photos and ID checks | — |
| Owner (you) | Business owner | Revenue, growth and safety numbers at a glance | — |

Members can be women, men, transgender or non-binary people, and each chooses who they want to see.

## Goals and success metrics

Success is measured at six months after launch: 10,000 verified members, with at least 5% of them paying. All targets are proposed and should be adjusted once real data comes in.

| Goal | Metric | Target at 6 months |
| --- | --- | --- |
| Grow a real member base | Members who passed selfie verification | 10,000 |
| Turn members into payers | Share of active members on a paid plan | 5% or more |
| Keep people coming back | Day-30 retention | 20% or more |
| Make matches happen | Share of new members with 1+ match in week one | 60% or more |
| Keep the platform safe | Median time to act on a report | Under 12 hours |
| Keep minors and sellers out | Accounts removed for being under 18 or selling sex, as a share of sign-ups | Tracked weekly, trending down |
| Feel fast on budget phones | Largest Contentful Paint on a 4G mid-range Android | Under 2.5 seconds |
| Collect payments reliably | Successful M-Pesa STK pushes out of those started | 85% or more |

## Functional requirements

The product has nine modules. This section lists everything the full product should do; Document 3 (MVP scope) decides what ships first.

### 1. Sign-up and login

- Sign up and log in with Google. SMS codes are left out to save their cost (docs/decisions.md).
- Date of birth is required, and anyone under 18 is blocked from finishing sign-up.
- Members accept the community rules, including the no-selling-sex rule, before their profile goes live.

### 2. Profile

- 2 to 6 photos, a short bio, age, county and town.
- Gender: woman, man, trans woman, trans man, non-binary, or self-described; plus who they want to see.
- Looking for: relationship, casual dating or friendship.
- Optional interests, height, languages and lifestyle tags.

### 3. Verification

- Selfie check: staff compare two live pictures, one with a hand sign, with the member’s photos. Until they approve, nobody sees the member and the member sees nobody. The selfie is deleted once they decide.
- Optional ID check confirms age 18+ and real identity; ID images are never shown to other members.

### 4. Discovery

- Card deck (like or pass) and a grid browse view.
- Filters: age range, gender, county or distance, looking for. Everyone shown is verified.
- Ranking favours verified, recently active and complete profiles.

### 5. Matching and chat

- A mutual like creates a match and opens a chat.
- Text, emoji and photos; photos arrive blurred until the receiver taps to view.
- Unmatch, block and report from inside every chat.
- Automatic scanning flags phone numbers, prices and payment requests in first messages.

### 6. Subscriptions and payments

- Plans and prices as set out in Monetization below.
- Pay by M-Pesa STK push; plan activates as soon as the payment is confirmed.
- Receipt in the app (M-Pesa sends its own SMS); renewal reminder in the app 3 days before expiry.

### 7. Notifications

- Push notifications (installed PWA) for new matches, messages and expiring plans, with notices in the app.
- Members choose which notifications they get.

### 8. Settings and privacy

- Incognito mode (only people you like can see you), hide age or distance, pause account.
- Download my data and delete my account, with deletion completed within 30 days.

### 9. Admin dashboard

- Queues for reports, new photos and verification checks, with approve, reject, warn, suspend and ban actions.
- Member search and full history per member (reports, payments, bans).
- Payments ledger, revenue by plan and day, failed payments and refunds.
- Settings for plan prices and lengths (changed without a code release), banned words and phrases, and announcements.
- Roles: owner, admin and moderator, with every action logged.

## Monetization

Revenue comes from one Premium subscription sold in three lengths and paid by M-Pesa. A free tier stays useful so the member base can grow. These prices are starting points: admins can change any plan’s price from the dashboard, and the new price applies to the next purchase.

| Plan | Price (KES) | Cost per day (KES) | What members get |
| --- | --- | --- | --- |
| Free | 0 | 0 | 25 likes a day, basic filters, chat with matches, read receipts |
| Premium — 1 week | 150 | 21 | Unlimited likes, see who liked you, advanced filters, incognito |
| Premium — 1 month | 450 | 15 | Everything in the weekly plan, plus 1 profile boost a week |
| Premium — 3 months | 1,100 | 12 | Everything in the monthly plan, at the best rate |

**Billing rules**

- Payment is by M-Pesa STK push: the member enters their number and approves on their phone.
- Plans do not renew automatically. Members get reminders 3 days and 1 day before expiry and pay again to renew.
- A plan starts only after M-Pesa confirms the payment, and every payment is stored with its M-Pesa receipt code.
- Refunds are handled by admins case by case and recorded in the payments ledger.
- Possible later add-ons: one-off profile boosts and a premium “Super like”.

## Trust, safety and compliance

Safety is the product’s main selling point. Three rules come before everything else: adults only, real people only, and no buying or selling of sex.

**Adults only**

- Date-of-birth gate at sign-up, selfie verification, and an ID check whenever age is in doubt or a member is reported.
- Any account suspected of belonging to a minor is suspended at once and reviewed.

**No commercial sex**

- Community rules ban offering, asking for or hinting at sex for money, gifts or “support”.
- Bios, photos and early chats are screened for prices, rates, phone numbers, payment requests and known code words; matches go to moderators.
- First offence: content removed and a warning. Clear selling: permanent ban, with the Google account blocked.

**Respect and safety**

- Block, report and unmatch everywhere; reports sent to moderators straight away.
- Explicit photos are banned on profiles. Chat photos arrive blurred.
- A safety centre with Kenyan-specific tips: meet in public, tell a friend, never send money.

**Privacy and law**

- Kenya’s Data Protection Act, 2019 treats sexual orientation and sex life as sensitive personal data. The business registers with the Office of the Data Protection Commissioner and keeps such data to a minimum, encrypted.
- Only adults appear on the site; there is no content involving minors and no adult or explicit content at all.
- Profiles are never indexed by search engines, and photos are never on public URLs.
- Terms of service, privacy policy and community rules are reviewed by a Kenyan lawyer before launch.

## Non-functional requirements

The app must feel instant on a budget Android phone over 4G and stay secure with sensitive personal data.

| Area | Requirement |
| --- | --- |
| Speed | Largest Contentful Paint under 2.5 s on 4G; first page load under 200 KB of JavaScript; images served as compressed WebP or AVIF |
| Devices | Mobile-first from 360 px wide; works on Chrome for Android, Safari on iPhone and desktop browsers |
| Installable | PWA with home-screen install, offline fallback page and push notifications |
| Availability | 99.5% monthly uptime; daily database backups kept for 30 days |
| Security | HTTPS everywhere, encrypted sensitive fields, rate limits on uploads, payments and messages, admin two-factor sign-in, audit log of admin actions |
| Scale | Comfortably serves 50,000 members and 2,000 people online at once without redesign |
| Real time | Chat messages delivered in under 1 second when both people are online |
| Accessibility | WCAG 2.2 AA: contrast, keyboard use, screen-reader labels, text that scales |
| Language | English at launch, with all text ready for Swahili translation |
| SEO | Only public pages (home, about, safety, blog) are indexed; member pages are never indexed |

## Out of scope, risks and open questions

**Not in this product**

- Native Android and iPhone apps (the PWA covers both for now).
- Video or voice calls, live streaming, events and group chats.
- Card and crypto payments.
- Any paid listing, advert or “service” profile of any kind.

**Risks**

| Risk | Impact | Response |
| --- | --- | --- |
| Payment gateway refuses the dating category | No revenue | Confirm acceptance in writing with two gateways before building payments |
| Sellers of sex or scammers move in | Legal exposure, lost trust | Screening, fast moderation, permanent bans, a visible zero-tolerance rule |
| Underage sign-ups | Serious legal and moral harm | Age gate, selfie and ID checks, instant suspension on suspicion |
| Data breach or outing of members | Harm to members, regulator action | Encryption, minimal data, private photo storage, security testing before launch |
| Too few members in an area (empty app) | Poor first impression, churn | Recruit early members in all three launch cities before opening, widen distance automatically, invite friends |

**Open questions**

- [ ] Brand name and domain: deferred. The site runs locally in development mode (localhost) under the working name until the name and domain are final (decided)
- [ ] Payment gateway: PayHero (decided; see Document 2)
- [ ] Prices: admins can change every plan’s price from the dashboard at any time (decided)
- [ ] Launch cities: Nairobi, Mombasa and Kisumu together (decided)
