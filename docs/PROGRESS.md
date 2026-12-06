# Progress and decisions

The running log for Pit Crew Planner. Read this after `CLAUDE.md` at the start of a session.
This repo is public, so private details (calendar IDs, emails, billing) are not kept here.

## Phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Setup | Done (Dec 6, 2026) | Sign-in tested on an iPhone in Safari with a school account |
| 2. Foundation | Not started | Waiting for the owner's go and file list approval |
| 3. Planning core | Not started | Needs `Game Bank Download.xlsx` in the project folder |
| 4. Rehearsal and after | Not started | |
| 5. AI coach | Not started | Owner stores the Claude API key in Secret Manager |
| 6. Integrations | Not started | Needs an SMTP app password or relay for the club email account, and a check that the service account can edit the shared calendar |

## What exists now

- **Live site:** https://pitcrew.club (GitHub Pages). It shows the sign-in screen only. Last deployed Dec 6, 2026 (commit 585e65a, the scoreboard sign-in screen).
- **Firebase project:** `pit-crew-planner` in the school's Google Cloud org, on the Blaze plan with a $10 budget alert. Firestore is created, and all rules deny everything until Phase 2. Google sign-in is on, and pitcrew.club and www.pitcrew.club are approved sign-in domains.
- **Service account** `pit-crew-calendar` for calendar sync. No key file exists or should ever be downloaded.
- **Code:** a Vite + React + TypeScript app that can be installed to a phone's home screen.
  - `src/auth/useAuth.ts`: Google popup sign-in. It signs out any account outside the school domain.
  - `src/auth/schoolDomain.ts` and its tests: the exact-domain check.
  - `src/components/RallyClock.tsx`: the 30-minute clock (27 show minutes).
  - `src/components/GoogleMark.tsx`: Google's "G" for the sign-in button.
  - `src/index.css`: the styles and design tokens.

## Decisions

| Date | Decision | Why |
|---|---|---|
| Dec 5 | Host on GitHub Pages at pitcrew.club from `coachweaver/coachweaver.github.io`. This replaces Firebase Hosting at plan.pitcrew.club | The owner wants the app at the root domain. The old site's files were removed on purpose and live only in git history |
| Dec 5 | Deploys run only by hand (Actions > Deploy to pitcrew.club > Run workflow). Pushing to `main` never deploys | No accidental deploys, and the 48-hour freeze before events is easy to keep |
| Dec 5 | Popup sign-in, not redirect | Redirect sign-in breaks in iPhone Safari when the site isn't on Firebase Hosting |
| Dec 5 | The school seal is the home screen icon (white square background) | The club belongs to the school |
| Dec 6 | The sign-in screen uses the "scoreboard" look: Big Shoulders Display for the wordmark and numbers, the system font for everything else, the seal top left, and a rally clock | Chosen from a design review. The owner likes the clock and keeps it for now, though it isn't required on the sign-in page |
| Dec 6 | Keep navy `#00205b` and cornflower `#6495ed` for now | A full club rebrand is being developed separately (see below) |

## Design notes

- **Reviews done:** a design-principles review (sign-in states, touch hover, layout shift, spacing scale) and an unslop pass (direction, type, layout). Both were on the sign-in screen.
- **Tokens:** spacing on a 4px scale. Secondary text is white at 78% (9.8:1 on navy), labels white at 66% (7.3:1). The error message is a solid `#ffe1e1` block with `#8a1010` text (7.9:1). Corners are 4px.
- **Font:** Big Shoulders Display, SIL Open Font License. Self-hosted in `public/fonts` as a Latin-only woff2, with the licence beside it.
- **Rebrand:** the owner is developing a full club brand (colours, fonts, mark, merch) with a separate Codex agent. Its results come back as a `pit-crew-brand/` folder with `HANDOFF.md` and `tokens.json`, which then get mapped into `src/index.css`.

## Open questions for the owner

1. How do the 3 locked rally minutes split between seating and dismissal? The clock assumes 2 and 1 until Settings defines the logistics blocks in Phase 2.
2. Should the sign-in screen stay as it is, or wait for the rebrand?
