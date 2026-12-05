# Pit Crew Planner

Plan pep rallies and home game events weeks ahead. Live at https://pitcrew.club.
Build notes for Claude Code are in `CLAUDE.md`. The product spec is `Pit Crew Planner Spec.md`.

## Run it on your computer

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the blanks (the Firebase web config).
3. In one terminal: `npm run emulators` (needs Java). This is a fake local Firebase, so you never touch real data.
4. In another terminal: `npm run dev`, then open the link it prints.
5. `npm test` runs the tests.

## Deploy

Pushing to `main` does not deploy. To publish, open the repo on GitHub, go to
Actions > Deploy to pitcrew.club > Run workflow. Never deploy within 48 hours of an event.
