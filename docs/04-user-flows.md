# User flow map

**Document 4 of 7**

## Screen map

The MVP has 26 screens in three areas: public pages, the member app and the admin dashboard. The member app uses a bottom tab bar with four tabs: Discover, Likes, Chats and Profile.

| Route | Screen | Who can open it |
| --- | --- | --- |
| `/` | Landing page: promise, how it works, safety, plans, sign-up button | Everyone |
| `/safety`, `/rules`, `/terms`, `/privacy` | Safety centre, community rules, legal pages | Everyone |
| `/signup` | Phone number entry with Turnstile check | Visitors |
| `/signup/verify` | SMS code entry | Visitors with a code sent |
| `/onboarding/basics` | Name, date of birth, gender, who to see, looking for, county and town | New members |
| `/onboarding/photos` | Upload 2–6 photos | New members |
| `/onboarding/rules` | Community rules, tick to accept | New members |
| `/verify` | Selfie liveness (Smile ID) | Members not yet verified |
| `/discover` | Card deck and filters | Members |
| `/likes` | Who liked you (full list for Premium, blurred for Free) | Members |
| `/matches` and `/chat/[id]` | Match list and one chat | Members with matches |
| `/profile`, `/profile/edit` | Own profile and editing | Members |
| `/u/[id]` | Another member’s full profile | Members (never public, never indexed) |
| `/premium` | Plans and M-Pesa checkout | Members |
| `/premium/status/[ref]` | Waiting for payment, then success or failure | Members who started a payment |
| `/settings` | Filters, notifications, pause, hide distance, delete account | Members |
| `/blocked` | Notice for suspended, banned or under-18 accounts | Blocked accounts |
| `/admin` | Overview numbers | Owner, admin, moderator |
| `/admin/code` | Authenticator app set-up and code, at every staff login | Owner, admin, moderator |
| `/admin/reports`, `/admin/photos`, `/admin/messages`, `/admin/selfies` | Moderation queues | Owner, admin, moderator |
| `/admin/members/[id]` | One member’s full record | Owner, admin, moderator |
| `/admin/payments` | Payments ledger, refunds, manual Premium | Owner, admin |
| `/admin/plans`, `/admin/rules`, `/admin/team` | Plans and prices, banned words, staff roles | Owner (team), owner and admin (plans, rules) |
| `/admin/log` | Audit log | Owner |

## Sign-up and onboarding

Sign-up takes seven steps with three checks before anyone reaches Discover. The date-of-birth check stops anyone under 18, and the photo check stops explicit or non-human photos.

![Sign-up and onboarding flow](diagrams/signup-onboarding.png)

```mermaid
flowchart TD
  G0["Continue with Google"] -->|first time| A
  G0 -->|phone already confirmed| L["Logged in"]
  A["Enter phone number, bot check"] --> B["Enter SMS code"]
  B -->|wrong code: retry, 5 tries max| B
  B --> C["Basics and date of birth"]
  C --> D{"18 or older?"}
  D -->|no| X["Blocked screen, no account"]
  D -->|yes| E["Upload 2 to 6 photos"]
  E --> F{"Photos pass check?"}
  F -->|no: upload another| E
  F -->|yes| G["Accept community rules"]
  G --> H["Selfie verification (Smile ID)"]
  H --> I{"Selfie matches?"}
  I -->|yes| J["Discover with Verified badge"]
  I -->|no| K["Browse only, cannot message; retry later"]
```

**Google** replaces the SMS at login, not the phone number. Someone new from Google confirms a number once at `/signup/phone` before anything else opens. If that number already has an account, the code logs them in to it and the empty Google login is removed; if it is blocked, neither login is kept. They only find out after entering the code, so nobody can check whether someone else’s number is on Nginyo. Members connect or disconnect Google in Settings.

A member whose selfie fails can still browse but cannot send messages, and can retry the selfie from their profile. Progress is saved after each step, so a member who leaves comes back to the same step.

## Discover, match and chat

A match needs two likes, and a message needs a verified sender. Every chat has block and report one tap away.

1. **Discover** shows one profile card at a time, filtered by the member’s settings. Verified, recently active and complete profiles come first.
2. **Like or pass.** A pass hides the card for 30 days. A like counts against the daily limit for Free members.
   - Free member hits 25 likes: an upgrade sheet opens, leading to Premium checkout. Closing it shows when likes reset (midnight, Nairobi time).
3. **Match.** If the other person already liked them, a “It’s a match” screen opens with a button to send a message. Both get a push notification.
4. **Open chat.** An unverified member sees “Verify to send messages” and a button to `/verify`. A verified member can type.
5. **Send a message.** It arrives in real time if the other person is online, otherwise as a push notification.
   - A message with contact details in the first 10 messages of a chat, or with a price, rate, payment request or selling words at any time, is still sent, but a copy goes to the moderators’ queue.
   - Notifications say only that there is a new match or message, never who or what.
6. **Unmatch, block or report** from the chat menu at any time. Block and unmatch remove the chat for both sides at once; a report also asks for a reason, offers to block in the same step, and goes to moderators. Unmatching is final. For 30 days after a match ends, each can still report or block the other from Settings, whoever ended it.

## Premium upgrade by M-Pesa

Premium switches on only when PayHero confirms the payment, never when the member taps Pay. Every attempt is saved first as pending, so no payment is lost if the member closes the app.

![Premium checkout flow](diagrams/premium-checkout.png)

```mermaid
flowchart TD
  A["Tap Upgrade (like limit hit, Likes tab, banner)"] --> B["Choose a plan (prices from database)"]
  B --> C["Confirm M-Pesa number"]
  C --> D["Send STK push via PayHero; save payment as pending"]
  D --> E["Member enters M-Pesa PIN on phone"]
  E --> F["Wait for PayHero callback; status check if no answer in 2 min"]
  F --> G{"Payment succeeded?"}
  G -->|yes| H["Premium starts; SMS receipt sent"]
  G -->|no| I["Failed or cancelled: show reason, offer Try again"]
  I -->|try again| C
```

PayHero’s callbacks aren’t signed, so a callback never starts Premium by itself: it makes the server ask PayHero for the payment’s status, and only that answer counts. The waiting screen asks too, every 20 seconds, and an hourly job checks payments still pending. After a day without an answer a payment is marked unconfirmed; a later confirmation still counts.

The waiting screen shows “Check your phone and enter your M-Pesa PIN” with a countdown. A payment confirmed after the member left the screen still starts Premium, and a push notification tells them.

## Plan expiry and renewal

Premium never renews by itself. Premium is on exactly until its end time, whatever the scheduled jobs do. A job runs every hour to send reminders, between 8:00 and 20:00 Kenyan time.

1. **3 days before expiry:** SMS and push “Your Premium ends on \[date\]. Renew with M-Pesa.” with a link to `/premium`.
2. **1 day before expiry:** the same reminder again.
3. **Member renews early:** the new plan starts when the current one ends, so no paid days are lost.
4. **Expiry time passes:** Free limits apply again, Premium filters are kept but do nothing, matches and chats stay, and a banner on Discover offers renewal for 14 days.
5. **Admin changes a price:** members already on a plan keep what they paid for; the new price applies from their next purchase.

## Moderation

Reports, photo flags and message flags all land in one queue, and every decision is logged. Anything involving selling sex, a possible minor or threats skips warnings and ends in a ban.

![Moderation flow](diagrams/moderation.png)

```mermaid
flowchart TD
  R["Member report"] --> Q["Moderation queue, oldest first"]
  P["Photo check flag"] --> Q
  MS["Message rule flag"] --> Q
  Q --> V["Moderator reviews profile, chat and past reports"]
  V --> D{"Breaks the rules?"}
  D -->|no| DI["Dismiss; reporter told it was reviewed"]
  D -->|yes| S{"How serious?"}
  S -->|first, minor| W["Warn: remove content, send warning"]
  S -->|repeat or serious| SU["Suspend 7 days"]
  S -->|selling sex, under 18, threats| BAN["Permanent ban: phone number blocked"]
  W --> L["Audit log: who, what, when"]
  SU --> L
  BAN --> L
  DI --> L
```

A member who reports someone can block them in the same step, so they never wait for a moderator to feel safe. A suspected minor is suspended at once, with no end date, and only the owner can give the account back or confirm a ban.

## Account and privacy flows

Each of these is reachable from Settings in two taps or fewer.

| Flow | What happens |
| --- | --- |
| Log in again | Phone number, SMS code, back to the last tab. Suspended or banned accounts land on `/blocked` |
| Edit profile | Changes save at once; new photos go through the photo check before showing |
| Pause account | Hidden from Discover and Likes; existing chats stay; unpause any time |
| Hide distance | Others see the town only, not the distance |
| Delete account | Confirm with an SMS code. Profile disappears from discovery and chats at once; all data, photos and selfies are erased within 30 days; payment records are kept as the law requires |
| Request my data | A form in Settings; the owner sends the export within 30 days (self-serve download comes in release 1.2) |
| Change phone number | Code sent to the old number and the new one, then the number is swapped |
