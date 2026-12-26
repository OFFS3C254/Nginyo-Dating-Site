# MVP scope

**Document 3 of 7**

## MVP goal

The MVP is the smallest Nginyo that lets a verified adult in Nairobi, Mombasa or Kisumu sign up, find someone, match, chat and pay for Premium by M-Pesa. Moderators must be able to keep it safe from day one.

The first launch has to prove three things:

1. **People sign up and verify.** At least 70% of new sign-ups send their selfie and are approved.
2. **People match and talk.** At least 60% of new members get a match in their first week.
3. **People pay.** At least 3% of active members buy Premium in the first 60 days.

**Fixed for the MVP:** working name Nginyo Kenya, built and tested locally first, PayHero for M-Pesa, admin-set prices, English only, three launch cities.

## Features in and out

Every PRD module ships in some form, but each is cut to its core. Safety features are never cut; convenience features wait.

| Module | In the MVP | Waits for a later release |
| --- | --- | --- |
| Sign-up and login | Google, date of birth with an 18+ block, community rules accepted | SMS codes, email login |
| Profile | 2–6 photos, bio, age, county and town, gender, who they want to see, looking for | Interests, height, languages, lifestyle tags |
| Verification | Staff compare a live selfie with the member’s photos; nobody meets anybody until approved; the selfie is deleted after the decision | Automatic face matching, government ID check (moderators handle doubtful ages by suspending and reviewing) |
| Discovery | Card deck (like or pass), filters for age, gender, county or distance | Grid browse, smarter ranking |
| Matching and chat | Mutual like opens a chat; text and emoji in real time; unmatch, block, report in every chat; rules flag phone numbers, prices and payment requests | Photos in chat (blurred), Claude second-pass checks, typing indicator |
| Subscriptions | Free + Premium plans read from the database, PayHero STK push, plan starts on payment callback, receipt in the app | Boosts, Super likes, promo codes |
| Notifications | In-app badges, Web Push for matches and messages, reminders in the app 3 days and 1 day before a plan expires | Email, per-type notification settings |
| Settings and privacy | Pause account, delete account (completed within 30 days), hide distance | Incognito, self-serve data download (handled by request until then) |
| Photo safety | Sightengine check on every upload; explicit photos rejected automatically | — |
| Safety centre | One page of Kenyan meet-up safety tips and the community rules | Share-my-date feature |

## Free vs Premium in the MVP

Premium sells three things people feel straight away: no like limit, seeing who already liked you, and sharper filters. Safety tools stay free for everyone.

| Feature | Free | Premium |
| --- | --- | --- |
| Likes per day | 25 (admin can change) | Unlimited |
| See who liked you | Blurred count only | Full list, like back in one tap |
| Filters | Age, gender, county | Plus distance radius, looking for, active in the last 7 days |
| Undo last pass | No | Yes |
| Chat with matches, with read receipts | Yes | Yes |
| Block, report, safety centre | Yes | Yes |

**Plans at launch** (admins can change prices and lengths at any time): 1 week KES 150, 1 month KES 450, 3 months KES 1,100. No automatic renewal; members pay again by M-Pesa after the reminders.

## Admin dashboard in the MVP

The MVP dashboard covers moderation, members, payments and settings. Charts and deeper reports wait until there is real data to look at.

| Area | In the MVP | Later |
| --- | --- | --- |
| Moderation queues | Reports, flagged photos, flagged messages; approve, remove, warn, suspend, ban | Priority scoring, bulk actions |
| Members | Search by email, name or ID; profile, photos, reports, payments and bans on one page | Notes between moderators, tags |
| Payments | Ledger with M-Pesa receipt codes and status; mark a refund; grant Premium manually | Revenue charts, exports |
| Plans and prices | Create, edit and switch off plans; change price, length and daily free likes | Promo codes, discounts |
| Rules | Banned words and phrases list used by the message and bio checks | Claude-assisted rule suggestions |
| Overview | Today’s sign-ups, verified members, active Premium plans, open reports, revenue | Retention and funnel charts (PostHog) |
| Team | Owner, admin and moderator roles; two-factor sign-in; every action in the audit log | Per-city moderator assignment |

## Launch criteria

The MVP goes live only when every box below is ticked. Until then, it runs locally and on a private staging link.

- [ ] A new member can go from Google login to sending their selfie in under 5 minutes, and from approval to first chat in under 5 minutes, on a mid-range Android over 4G
- [ ] Under-18 dates of birth are blocked, and a suspended account cannot log back in
- [ ] Nobody can see, like or message anyone before staff approve their selfie, and the selfie is deleted after the decision
- [ ] Explicit photos are rejected on upload, and bios or messages with prices, rates or phone numbers are flagged to moderators
- [ ] A KES 1 PayHero test payment activates Premium, and a failed or cancelled payment does not
- [ ] Changing a plan price in the dashboard changes what members are charged, with no code release
- [ ] Expiry reminders arrive in the app 3 days and 1 day before a plan ends, and Premium switches off on the expiry date
- [ ] Block, report, unmatch and delete account all work, and a deleted account disappears from discovery straight away
- [ ] Row-level security tests show a member cannot read another member’s private data or photos
- [ ] Playwright tests pass for sign-up, verify, like, match, chat and pay on a phone-sized screen
- [ ] Terms, privacy policy and community rules reviewed by a Kenyan lawyer, and ODPC registration done
- [ ] PayHero has confirmed in writing that it accepts the dating category
- [ ] At least 300 early members recruited across the three cities before the public opening

## After the MVP

Later features are grouped into two releases, in order of what members are most likely to pay for or need. Real usage data after launch can reorder them.

**Release 1.1 — more reasons to pay**

- Incognito mode for Premium
- Profile boosts and Super likes as one-off M-Pesa purchases
- Photos in chat, arriving blurred until tapped
- Claude second-pass check on flagged bios and messages

**Release 1.2 — trust and reach**

- Automatic face matching or a government ID check, once there is money for it
- Swahili version of the whole app
- Grid browse and smarter ranking
- Self-serve data download and per-type notification settings
- Revenue, retention and funnel charts in the dashboard
- More cities after the first three are healthy
