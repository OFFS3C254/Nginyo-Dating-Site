I'm building Nginyo Kenya, a mobile-first dating web app (PWA) for verified Kenyan adults (18+) in Nairobi, Mombasa and Kisumu, paid for with M-Pesa subscriptions through PayHero. The full plan is already in this folder:

- docs/01-prd.md: product requirements
- docs/02-tech-stack.md: tech stack, third-party tools and APIs
- docs/03-mvp-scope.md: what is in the first launch
- docs/04-user-flows.md: screen map and user flows (with Mermaid diagrams)
- docs/05-ui-design.md: colours, fonts, spacing, components, copy, design tokens
- docs/06-development-plan.md: phases, folder structure, database tables, env variables, testing
- docs/07-documentation.md: CLAUDE.md, README outline, moderator handbook, runbooks
- design/style-preview.html: the visual reference for the "Jacaranda and Flame" look

Read every file in docs/ and open design/style-preview.html before you write anything. Then give me a short plan for Phase 0 and wait for my "go".

## This session: Phase 0 (Foundation) only

Do only Phase 0 from docs/06-development-plan.md. Do not start Phase 1. Everything runs locally on localhost; there is no domain yet.

1. **Check my tools.** Report the versions of Node.js (current LTS needed), pnpm, git, Docker Desktop and the Supabase CLI. If any are missing, give me the exact install command for my operating system and wait until I confirm.
2. **Create CLAUDE.md** at the project root, with exactly the content of the code block under "CLAUDE.md" in docs/07-documentation.md. Follow it for the rest of this session.
3. **Scaffold Next.js 16** in this folder with pnpm. Use the App Router, TypeScript strict, Tailwind CSS v4, ESLint, no src/ folder and the `@/*` import alias. Do not delete or overwrite docs/, design/, CLAUDE.md or this file. If create-next-app refuses a non-empty folder, scaffold into a temporary folder and move the files in.
4. **Install the foundation libraries** listed in docs/02-tech-stack.md that Phase 0 needs: shadcn/ui (restyled to our tokens), lucide-react, motion, zod, @supabase/supabase-js and @supabase/ssr, @serwist/next for the PWA, next-intl for messages/en.json, Prettier, Vitest with Testing Library, and Playwright. Don't add the payment, SMS or ID libraries yet.
5. **Design system.** Copy the CSS under "Design tokens for Tailwind CSS v4" in docs/05-ui-design.md into app/globals.css. Load Familjen Grotesk (600, 700) and Atkinson Hyperlegible Next (400, 600) with next/font/google as the CSS variables `--font-familjen` and `--font-atkinson`. Set `<html lang="en-KE">`. Dark mode follows the phone's setting.
6. **Folder structure.** Create the layout from "Project structure" in docs/06-development-plan.md: route groups app/(public), app/(auth), app/(member) and app/admin, plus components/, lib/, messages/en.json, supabase/ and tests/. Keep empty folders with a .gitkeep. Don't build fake features.
7. **Supabase (local).** Run `supabase init`. Write a first migration that enables PostGIS and creates the `plans` and `app_settings` tables from docs/06, with row-level security and policies: everyone can read active plans; only staff can edit, and staff comes later, so for now no one edits through the API. Seed the three launch plans (1 week KES 150, 1 month KES 450, 3 months KES 1,100) and the settings: 25 free likes a day, and reminders 3 days and 1 day before expiry. Add pgTAP tests for the policies.
8. **Environment.** Create .env.example with exactly the variables listed under "Environment variables" in docs/06, all empty. Make sure .env*.local is git-ignored. Never ask me to paste keys into this chat.
9. **Landing page.** Build `/` from the "Landing page hero" wireframe and the rules in docs/05. Use one jacaranda button, "Join with your phone number", linking to /signup, which can be a placeholder page for now. Add short sections on how it works, safety, and plans. The plans section reads prices from the local database, so changing a price in the database changes the page. Every word of copy goes in messages/en.json. It must look right at 360 px and in dark mode, and match design/style-preview.html.
10. **Scripts and checks.** In package.json, add the scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e` and `format`. Write one Vitest test, for a small helper that works out the price per day, and one Playwright test that opens `/` at 360 × 800 and checks the headline and button. Add .github/workflows/ci.yml that runs lint, typecheck and unit tests on every push.
11. **Project docs.** Write README.md following "README outline" in docs/07. Create docs/decisions.md with the decisions already made, in the format shown in docs/07:
    - three launch cities together
    - PayHero for M-Pesa, with IntaSend as backup
    - prices set by admins
    - manual M-Pesa renewal
    - local development until the brand name and domain are final
    - the Jacaranda and Flame design

    Create CHANGELOG.md with an Unreleased section saying "Added: project foundation".
12. **Git.** Run `git init` on branch main and make one commit, "Phase 0: foundation". Don't push; give me the commands to create a private GitHub repo and push.

## When you finish

Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` and `supabase test db`, and report the real results. Fix any failures before saying Phase 0 is done. Then:

- tell me how to open the site (`supabase start`, `pnpm dev`, localhost:3000)
- list the outside accounts from the checklist in docs/02-tech-stack.md that I should open now
- tell me what Phase 1 will cover

Then stop.

## Rules that always apply

- Nginyo must never let anyone advertise, sell or buy sex: no rates, no "services", no paid listings. If any request would allow it, stop and tell me.
- Adults only. Never weaken the age or verification checks.
- Row-level security on every table, from the migration that creates it.
- Use only the design tokens and fonts from docs/05. No new colours, no gradients apart from the photo scrim, and no emoji.
- Small, working steps. Ask me when a decision isn't covered by the docs instead of guessing.
