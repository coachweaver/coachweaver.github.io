# Progress and decisions

The running log for Pit Crew Planner. Read this after `CLAUDE.md` at the start of a session.
This repo is public, so private details (calendar IDs, emails, billing) are not kept here.

## Phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Setup | Done (Dec 6, 2026) | Sign-in tested on an iPhone in Safari with a school account |
| 2. Foundation | Done (Dec 6, 2026) | All 5 features tested on the emulators, then deployed. The owner is the first Sponsor |
| 3. Planning core | Not started | Needs `Game Bank Download.xlsx` in the project folder |
| 4. Rehearsal and after | Not started | |
| 5. AI coach | Not started | Owner stores the Claude API key in Secret Manager |
| 6. Integrations | Not started | Needs an SMTP app password or relay for the club email account, and a check that the service account can edit the shared calendar |

## What exists now

- **Live site:** https://pitcrew.club (GitHub Pages). Sign-in, then Events (empty until Phase 3), Roster (Sponsors) and Settings. Last deployed Dec 6, 2026 (commit 5bb551a, Phase 2).
- **Firebase project:** `pit-crew-planner` in the school's Google Cloud org, on the Blaze plan with a $10 budget alert. Firestore holds `settings/app` (seeded Dec 6) and `users`. The Phase 2 rules are live. Functions `setRole` and `onUserCreated` run on Node 22 in us-central1. Google sign-in is on, and pitcrew.club and www.pitcrew.club are approved sign-in domains.
- **Service account** `pit-crew-calendar` for calendar sync. No key file exists or should ever be downloaded.
- **Code:** a Vite + React + TypeScript app that can be installed to a phone's home screen.
  - `src/auth/useAuth.ts`: Google popup sign-in. It signs out any account outside the school domain.
  - `src/auth/schoolDomain.ts` and its tests: the exact-domain check.
  - `src/components/RallyClock.tsx`: the 30-minute clock (27 show minutes).
  - `src/components/GoogleMark.tsx`: Google's "G" for the sign-in button.
  - `src/index.css`: the styles and design tokens.

- **Phase 2 (live since Dec 6):**
  - `firestore.rules` and `tests/rules/foundation.test.ts`: the school domain check (read from `settings/app`), roles from the claim, officer terms, and the rules for `users` and `settings/app`. Everything else stays closed until Phase 3. 35 tests.
  - `functions/`: `setRole` (Sponsor only, can't change your own role) and `onUserCreated` (creates a Viewer record, never overwrites one). Role logic tests in `functions/src/roles.test.ts`.
  - `scripts/`: `seedSettings.ts`, `setFirstSponsor.ts`, and `devUsers.ts` (emulators only).
  - `src/lib/permissions.ts`: the roles table as one tested function. `src/shell/`: the tabs, "Preview as viewer", and mode context.
  - Screens: Events (an empty state until Phase 3), Roster (Sponsors only: role changes with a confirm sheet and undo, team picker), Settings (everyone can read it, Sponsors edit one section at a time).

## Deploying functions and rules

Done once for Phase 2 on Dec 6. For a fresh project, or to repeat it: only when the owner asks, and not within 48 hours of an event. The order matters, because the rules read `settings/app` and lock everyone out if it's missing. The first functions deploy can fail with "Repository gcf-artifacts not found". Deploying again fixes it.

1. `gcloud auth application-default login` and `gcloud auth application-default set-quota-project pit-crew-planner`
2. `node scripts/seedSettings.ts --live`
3. `firebase deploy --only functions,firestore:rules`
4. Sign in at pitcrew.club once, then `node scripts/setFirstSponsor.ts <owner email> --live`
5. Run the Pages workflow to publish the new screens.

## Decisions

| Date | Decision | Why |
|---|---|---|
| Dec 5 | Host on GitHub Pages at pitcrew.club from `coachweaver/coachweaver.github.io`. This replaces Firebase Hosting at plan.pitcrew.club | The owner wants the app at the root domain. The old site's files were removed on purpose and live only in git history |
| Dec 5 | Deploys run only by hand (Actions > Deploy to pitcrew.club > Run workflow). Pushing to `main` never deploys | No accidental deploys, and the 48-hour freeze before events is easy to keep |
| Dec 5 | Popup sign-in, not redirect | Redirect sign-in breaks in iPhone Safari when the site isn't on Firebase Hosting |
| Dec 5 | The school seal is the home screen icon (white square background) | The club belongs to the school |
| Dec 6 | The sign-in screen uses the "scoreboard" look: Big Shoulders Display for the wordmark and numbers, the system font for everything else, the seal top left, and a rally clock | Chosen from a design review. The owner likes the clock and keeps it for now, though it isn't required on the sign-in page |
| Dec 6 | Keep navy `#00205b` and cornflower `#6495ed` for now | A full club rebrand is being developed separately (see below) |
| Dec 6 | Up to 5 features per session (CLAUDE.md said 1) | The owner's call for Phase 2 |
| Dec 6 | The first Sponsor is set by a one-time script run on the owner's Mac with their own gcloud sign-in. No key file | Only a Sponsor can hand out roles, so the first one has to come from outside the app |
| Dec 6 | Pep rally logistics default to 2 minutes for arrival and seating and 1 for dismissal. Sponsors can change them in Settings | Owner approved |
| Dec 6 | Roles: `sponsor`, `officer`, `member`, or no claim (Viewer). Officers carry `officerUntil` in the claim, so the rules end the term on time with no scheduled job. An expired officer acts as a member | Simple, and the rules and the app use the same date |
| Dec 6 | Members and officers are on the roster automatically (`onRoster` follows the role) | One less thing for a Sponsor to keep in sync |
| Dec 6 | A Sponsor can't change their own role | Stops the club from locking itself out |
| Dec 6 | Viewers can read only their own `users` record. Members and up can read the roster | Teachers and other students who sign in shouldn't see every club member's email |
| Dec 6 | Required fields show read-only in Settings | The rules hardcode them (CLAUDE.md), so an editable list would disagree with what the database enforces |
| Dec 6 | The 2026-27 school year ends May 14, 2027. Officer roles end after that day | Owner's answer |
| Dec 6 | Cloud Functions run on Node 22, not Node 20 | Node 20 reached end of life in April 2026 |
| Dec 6 | The school domain can't be changed from the app | A typo there would lock everyone out |

## Design notes

- **Reviews done:** a design-principles review (sign-in states, touch hover, layout shift, spacing scale) and an unslop pass (direction, type, layout). Both were on the sign-in screen.
- **Tokens:** spacing on a 4px scale. Secondary text is white at 78% (9.8:1 on navy), labels white at 66% (7.3:1). The error message is a solid `#ffe1e1` block with `#8a1010` text (7.9:1). Corners are 4px.
- **Font:** Big Shoulders Display, SIL Open Font License. Self-hosted in `public/fonts` as a Latin-only woff2, with the licence beside it.
- **Phase 2 reviews:** charles-design-laws shaped the shell, roster and settings (text-only tabs ordered Events, Roster, Settings, visible role and team chips, one edit card per settings section, "days before" in place of negative offsets). A charles-polish pass added press states, a sliding confirm sheet and toast with reduced-motion fallbacks, and moved Sign out to the bottom of Settings. Every screen was checked at 390 x 844 with no sideways scroll.
- **Rebrand:** the owner is developing a full club brand (colours, fonts, mark, merch) with a separate Codex agent. Its results come back as a `pit-crew-brand/` folder with `HANDOFF.md` and `tokens.json`, which then get mapped into `src/index.css`.

## Open questions for the owner

1. Should the sign-in screen stay as it is, or wait for the rebrand?
2. The home game time boxes per sport (Basketball, Football, Soccer, Volleyball) are guesses. Sponsors should check them in Settings.
3. Viewers can't read the roster, so in Phase 3 owner names on segments need another way to reach viewers (for example a name copied onto each segment). Decide then.
