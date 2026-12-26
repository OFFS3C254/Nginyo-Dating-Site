# UI design plan

**Document 5 of 7**

See the whole look on one board in the [Nginyo style preview](https://claude.ai/artifact/LVmfAx6rophJ4CUnU3cRP1): palette, type, buttons, controls and two app screens. It goes into the final documents package.

## Design direction

The look is called **Jacaranda and Flame**, after the two trees that colour Nairobi’s streets: purple jacaranda and the red Nandi flame. It gives Nginyo a palette that feels Kenyan and romantic without copying the red-orange gradients of global dating apps.

- **Calm by default, warm at the moment of connection.** Screens are light, quiet and mostly jacaranda and white. Flame red appears only where something happens between two people: Like, a match, a new message.
- **Photos lead.** Members’ faces are the content. Interface chrome stays thin so photos fill the screen on a small phone.
- **Trust is visible.** The green Verified seal, clear safety links and plain wording make it obvious this is a safe, real-people platform.
- **Built for budget Android phones.** Two font files, no background video, no heavy effects, and every screen readable in sunlight.
- **One signature moment.** When two people match, their photos slide together and a few jacaranda petals fall once across the screen. Nowhere else does the app animate without being touched.

These choices also rule things out: no gradient washes, no neon, no stock photos of couples, no sexualised imagery anywhere.

## Colour palette

Four colours and five neutrals carry the whole app, and each has one job. Every text and button pairing below passes WCAG AA contrast (4.5:1 or better); contrast is measured against each mode’s background.

| Token | Light mode | Dark mode | Job | Contrast |
| --- | --- | --- | --- | --- |
| `jacaranda` | #5B3E96 | #B9A3E3 | Brand, primary buttons, links, active tab | 7.5:1 light, 8.3:1 dark |
| `jacaranda-mist` | #EDE7F6 | #2A2140 | Selected chips, soft panels, input fill | Background only |
| `flame` | #C8371F | #F26A4F | Like button, match screen, unread dots | 4.8:1 light, 6.1:1 dark |
| `acacia` | #2F7D5B | #4FB58A | Verified seal, success messages | 4.6:1 light, 7.3:1 dark |
| `marigold` | #E9A23B | #E9A23B | Warnings, expiring-plan banner (dark text on it) | 7.8:1 with ink |
| `ink` | #22182E | #EDE7F6 | Main text | 15.7:1 light, 15.3:1 dark |
| `ink-muted` | #6E6480 | #A89DBA | Secondary text, timestamps, hints | 5.1:1 light, 7.2:1 dark |
| `paper` | #F7F5FB | #17111F | App background | — |
| `surface` | #FFFFFF | #211A2C | Cards, sheets, inputs | — |

**Rules for colour**

- Flame marks moments between people. When an error needs red, it always comes with an error icon and a written reason, so Like never reads as a warning.
- Jacaranda is the only colour for primary actions. A screen has at most one jacaranda button.
- Acacia green is reserved for verification and confirmed payments, so the seal always means something.
- Dark mode follows the phone’s setting from day one, because much of the app’s use will be in the evening.

## Typography

Two typefaces, both free on Google Fonts and loaded with `next/font`, so they download once and never shift the layout. Familjen Grotesk gives headings a warm, slightly quirky voice; Atkinson Hyperlegible Next keeps body text easy to read on small, cheap screens and in sunlight.

| Role | Typeface | Weights used |
| --- | --- | --- |
| Display and headings: names on profile cards, screen titles, landing page headline | Familjen Grotesk | 600, 700 |
| Body and interface: bios, chat, buttons, forms, labels, admin tables | Atkinson Hyperlegible Next | 400, 600 |
| Numbers in the admin dashboard | Atkinson Hyperlegible Next with tabular figures | 400, 600 |

**Type scale** (major third, ratio 1.25, base 16 px)

| Token | Size / line height | Typeface and weight | Used for |
| --- | --- | --- | --- |
| `display` | 39 / 44 px | Familjen Grotesk 700, letter-spacing −1% | Landing headline, “It’s a match” |
| `h1` | 31 / 36 px | Familjen Grotesk 700 | Name and age on profile cards, screen titles |
| `h2` | 25 / 30 px | Familjen Grotesk 600 | Section titles, plan names |
| `h3` | 20 / 26 px | Familjen Grotesk 600 | Sheet titles, chat header names |
| `body` | 16 / 24 px | Atkinson 400 | Bios, messages, paragraphs |
| `body-strong` | 16 / 24 px | Atkinson 600 | Buttons, field labels |
| `small` | 14 / 20 px | Atkinson 400 | Hints, town and distance, timestamps |
| `tiny` | 12 / 16 px | Atkinson 600 | Badges, counters |

**Rules for type**

- Sentence case everywhere, including buttons and tabs. No all-caps labels.
- Body text never runs wider than 65 characters; on desktop, text columns stay narrow while photos can be wide.
- Text is left-aligned, except the match screen and empty states, which are centred.
- Body text is never smaller than 16 px, so phones do not zoom into form fields.

## Spacing, layout, corners and elevation

All spacing comes from a 4 px grid, and the member app is designed at 360 px wide first. On larger screens the member app stays a centred 480 px column; only the landing page and admin dashboard use the full width.

| Token | Value | Typical use |
| --- | --- | --- |
| `space-1` | 4 px | Icon to label |
| `space-2` | 8 px | Between chips, inside badges |
| `space-3` | 12 px | Inside small buttons and inputs |
| `space-4` | 16 px | Screen side margins on phones, card padding |
| `space-6` | 24 px | Between groups in a form |
| `space-8` | 32 px | Between sections |
| `space-12` | 48 px | Landing page section gaps on phones |
| `space-16` | 64 px | Landing page section gaps on desktop |

**Corners follow hierarchy, not one radius for everything:** profile photo cards 24 px, sheets 20 px (top corners only), buttons and inputs 12 px, chips and the Verified seal fully round, admin tables 8 px.

**Elevation:** only two things float. The profile card in Discover has one soft shadow tinted with ink (`0 12px 32px rgb(34 24 46 / 0.18)`), and bottom sheets cast a short shadow upward. Everything else is flat and separated by space or a 1 px line.

**Breakpoints:** 360 px (design base), 640 px (large phones and small tablets), 1024 px (desktop: landing and admin get multi-column layouts).

**Discover screen** (phone, 360 px)

```
+----------------------------------+
| Nginyo               [filters]   |  56 px top bar
|                                  |
| +------------------------------+ |
| |                              | |
| |         member photo         | |  card fills ~70% of height,
| |       (tap edges to see      | |  24 px corners, one shadow
| |         more photos)         | |
| |                              | |
| | Wanjiru, 29     [Verified]   | |  name: h1 on a dark photo scrim
| | Nakuru • 12 km               | |  small, white
| +------------------------------+ |
|                                  |
|      ( Pass )      ( Like )      |  64 px round buttons,
|                                  |  Like in flame
|----------------------------------|
| Discover  Likes  Chats  Profile  |  64 px bottom tab bar
+----------------------------------+
```

**Landing page hero** (phone)

```
+----------------------------------+
| Nginyo                 [Log in]  |
|                                  |
| Meet real, verified people in    |  display type, left-aligned
| Nairobi, Mombasa and Kisumu.     |
|                                  |
| Every member passes a selfie     |  body, ink-muted
| check. Pay by M-Pesa, from       |
| KES 150 a week.                  |
|                                  |
| [ Join Nginyo ]                  |  one jacaranda button
|                                  |
| +------------------------------+ |
| |  real app screen: Discover   | |  the product itself, not
| |  card with Verified seal     | |  stock photos of couples
| +------------------------------+ |
+----------------------------------+
```

## Core components

The app is built from about a dozen components, based on shadcn/ui and restyled with these tokens. Every interactive component has default, pressed, focused, disabled and loading states.

| Component | Look | Notes |
| --- | --- | --- |
| Primary button | Jacaranda fill, white text, 48 px tall, 12 px corners | One per screen; shows a spinner and keeps its label while loading |
| Secondary button | Jacaranda outline, jacaranda text | For the second choice on a screen |
| Like and Pass buttons | 64 px circles; Like flame-filled with a heart, Pass white with an × | Big targets for one-thumb use |
| Google button | Secondary button with Google’s own four-colour logo, unchanged | The one exception to our colours: Google requires it |
| Text input | Jacaranda-mist fill, 12 px corners, 48 px tall, label above | Error text below in words, never colour alone |
| Phone input | Fixed +254 prefix, digits only, spaced as 7XX XXX XXX | Accepts 07… and 7… and normalises both |
| Code input | Six boxes, auto-advance, paste fills all, fills from a password manager | For the staff authenticator only |
| Chip | Fully round; selected is jacaranda-mist with jacaranda text | Filters, gender, looking for |
| Verified seal | Acacia circle with a white tick, beside the name | Tapping it explains what verification means |
| Profile card | Full-bleed photo, ink scrim at the bottom, name and age in h1 white | Photo dots at the top show how many photos |
| Chat bubble | Own messages jacaranda with white text; theirs surface with ink text | Time and read state in small text below |
| Bottom sheet | Surface, 20 px top corners, drag handle | Filters, report, upgrade prompt |
| Toast | Ink background, white text, bottom of screen above the tab bar | Confirms actions: “Blocked”, “Report sent” |
| Plan card | Surface with 1 px line; selected plan gets a 2 px jacaranda border | Shows price per day under the total |
| Admin table | Dense rows, 8 px corners, tabular numbers, sticky header | Status shown as a coloured dot plus a word |

## Motion, imagery and icons

Motion explains what changed after a tap; it is never decoration. The match moment is the single exception, and it plays once.

- **Card swipe:** the card follows the finger and tilts up to 8°; release past 30% of the width to like or pass, otherwise it springs back. Buttons do the same animation.
- **Match moment:** the two photos slide in from the sides and overlap, then 6–8 jacaranda petals drift down over 1.2 seconds. No confetti, no sound.
- **Sheets and toasts:** slide in over 200 ms, out over 150 ms.
- **Reduced motion:** if the phone asks for less motion, cards fade instead of flying and the petals are skipped.
- **Photos:** members’ own photos only. Marketing pages use real app screens and illustrations of jacaranda and flame-tree blossoms, never stock couples.
- **Icons:** Lucide icon set, 24 px, 1.75 px stroke, one style everywhere.
- **Empty states:** a small petal illustration with one sentence and one button, for example “No one new nearby right now. Widen your distance to see more people.” and a Change filters button.

## Voice and copy

Nginyo talks like a friendly, respectful Kenyan host: plain English, warm, never crude, never pushy. Every button says exactly what it does, and the same action keeps the same word everywhere.

| Situation | Write | Not |
| --- | --- | --- |
| Payment button | Pay KES 450 with M-Pesa | Submit, Continue |
| Waiting for payment | Check your phone and enter your M-Pesa PIN | Processing… |
| Payment failed | The payment was cancelled on your phone. Try again when you’re ready. | Oops! Something went wrong |
| Wrong code (staff) | That code didn’t match. Check your authenticator app and try again. | Invalid input |
| Verification needed | One step left: your selfie. Our team compares it with your photos. | Access denied |
| Like limit | You’ve used today’s 25 likes. They reset at midnight, or get unlimited likes with Premium. | Upgrade now!!! |
| Report sent | Report sent. We’ll review it, and you won’t see this person again. | Thank you for your feedback |

The app never uses sexual slang, innuendo or wording that could suggest anything is for sale. All copy is kept in one translation file so the Swahili version in release 1.2 is a translation job, not a code change.

## Accessibility rules

Every screen meets WCAG 2.2 AA before it is called done.

- [ ] Text and buttons meet the contrast ratios in the palette table, in light and dark mode
- [ ] Tap targets are at least 44 × 44 px, with at least 8 px between them
- [ ] Visible focus ring on everything keyboard-reachable: 2 px jacaranda ring with a 2 px gap
- [ ] Every photo has alt text (“Photo 2 of Wanjiru”); decorative petals are hidden from screen readers
- [ ] Errors are written out in words next to the field, never shown by colour alone
- [ ] Swipe actions always have button equivalents
- [ ] Text can be enlarged to 200% without anything being cut off
- [ ] Reduced-motion setting respected everywhere
- [ ] The language is set on the page (`lang="en-KE"`), so screen readers pronounce text correctly

## Design tokens for Tailwind CSS v4

This file goes into `app/globals.css` as it stands, and Claude Code builds every screen from these names. Tailwind v4’s default spacing unit is already 4 px, so `p-4` is 16 px and matches the spacing table.

```css
@import "tailwindcss";

:root {
  --jacaranda: #5B3E96;
  --jacaranda-mist: #EDE7F6;
  --flame: #C8371F;
  --acacia: #2F7D5B;
  --marigold: #E9A23B;
  --ink: #22182E;
  --ink-muted: #6E6480;
  --paper: #F7F5FB;
  --surface: #FFFFFF;
  --line: #E2DCEC;
}

@media (prefers-color-scheme: dark) {
  :root {
    --jacaranda: #B9A3E3;
    --jacaranda-mist: #2A2140;
    --flame: #F26A4F;
    --acacia: #4FB58A;
    --ink: #EDE7F6;
    --ink-muted: #A89DBA;
    --paper: #17111F;
    --surface: #211A2C;
    --line: #352B47;
  }
}

@theme inline {
  --color-jacaranda: var(--jacaranda);
  --color-jacaranda-mist: var(--jacaranda-mist);
  --color-flame: var(--flame);
  --color-acacia: var(--acacia);
  --color-marigold: var(--marigold);
  --color-ink: var(--ink);
  --color-ink-muted: var(--ink-muted);
  --color-paper: var(--paper);
  --color-surface: var(--surface);
  --color-line: var(--line);

  /* set by next/font: variable "--font-familjen" and "--font-atkinson" */
  --font-display: var(--font-familjen), system-ui, sans-serif;
  --font-sans: var(--font-atkinson), system-ui, sans-serif;

  --text-display: 2.4375rem;
  --text-display--line-height: 2.75rem;
  --text-h1: 1.9375rem;
  --text-h1--line-height: 2.25rem;
  --text-h2: 1.5625rem;
  --text-h2--line-height: 1.875rem;
  --text-h3: 1.25rem;
  --text-h3--line-height: 1.625rem;
  --text-body: 1rem;
  --text-body--line-height: 1.5rem;
  --text-small: 0.875rem;
  --text-small--line-height: 1.25rem;
  --text-tiny: 0.75rem;
  --text-tiny--line-height: 1rem;

  --radius-card: 24px;
  --radius-sheet: 20px;
  --radius-control: 12px;
  --radius-table: 8px;

  --shadow-card: 0 12px 32px rgb(34 24 46 / 0.18);
  --shadow-sheet: 0 -4px 16px rgb(34 24 46 / 0.12);
}

body {
  background: var(--paper);
  color: var(--ink);
  font-family: var(--font-sans);
}
```
