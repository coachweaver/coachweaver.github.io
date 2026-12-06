# Pit Crew Planner

Plan pep rallies and home game events weeks ahead. Live at https://pitcrew.club.

- `CLAUDE.md`: build rules for Claude Code (stack, roles, data model, guardrails)
- `Pit Crew Planner Spec.md`: the product spec
- `docs/PROGRESS.md`: phase status, decisions, design notes and open questions

Phases 1 (setup) and 2 (foundation) are built. The live site still shows only the Phase 1 sign-in screen until the next deploy.

## Run it on your computer

1. `npm install` and `npm --prefix functions install`
2. Copy `.env.example` to `.env.local` and fill in the blanks (the Firebase web config). These values are public, but `.env` files stay out of git.
3. In one terminal: `npm run emulators`. This starts a fake local Firebase, so you never touch real data. It needs Java (`brew install openjdk@21`). The script finds it on its own.
4. In another terminal, once: `node scripts/seedSettings.ts` (default settings) and `node scripts/devUsers.ts` (one fake account per role).
5. `npm run dev`, then open the link it prints. Sign in through the emulator's Google window, or in the browser console run `__devSignIn('dev-officer')` (also `dev-sponsor`, `dev-member`, `dev-viewer`).
6. Tests: `npm test` (app logic), `npm --prefix functions test` (role logic), `npm run test:rules` (security rules, starts its own emulator, so stop `npm run emulators` first). `npm run build` checks types and builds the site into `dist/`.

Scripts in `scripts/` use the emulators unless you add `--live`.

## Deploy

Pushing to `main` does not deploy. To publish, open the repo on GitHub and go to
Actions > Deploy to pitcrew.club > Run workflow. Never deploy within 48 hours of an event.

The deploy builds with the Firebase web config stored as GitHub repo variables (`VITE_FIREBASE_*`, `VITE_SCHOOL_DOMAIN`).

## Fonts and images

- **Big Shoulders Display** (SIL Open Font License), self-hosted in `public/fonts` with its licence.
- **The school seal** (`public/seal.png`, and the home screen icons in `public/icons`) belongs to Greer Middle College Charter High. It's used here because Pit Crew is a school club.
