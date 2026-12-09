# Progress and decisions

The running log for Pit Crew Planner. Read this after `CLAUDE.md` at the start of a session.
This repo is public, so private details (calendar IDs, emails, billing) are not kept here.

## Start here next time (as of Dec 8, 2026)

- **Dec 8 work:** see "Dec 8, 2026" below. Next up, owner to choose: user matrix, reports, meeting tasks, Guide rewrite.

- **Latest work (Dec 7, all live):** roster name and invite editing, the Plan tab redesign around the add slot, and the demo pep rally (see those sections below).
- **Demo pep rally** is live at `#/events/demo-rally` for a club meeting. Remove it afterwards with `node scripts/demoRally.ts --remove --live`.
- **Emulator health:** on Dec 7 the Firestore emulator slowed down (its debug log had grown huge) and a slow delete trigger kept removing a re-created doc. Restart the emulators and delete `firestore-debug.log` before the next session.
- **Owner questions answered Dec 7, ideas waiting for a yes:** see "How tasks and the debrief work" below.
- **Old notes below from Dec 6:**

- Phases 1 to 5 are live at pitcrew.club (Phase 5, the AI coach, deployed Dec 6 after 4 voice test runs, the last with all hard rules holding).
- Phase 6 (calendar sync and emails) was deployed Dec 6. Setup steps 1 to 4 and 6 are done.
- Email works: `sendMail` was deployed Dec 6 and a live test email to the owner was marked sent.
- Calendar works: `calendarSync` signs in as the club account (the school blocks sharing with the service account). On Dec 6 all 3 rallies got their 7 entries (21 in all, checked on the calendar), and a test email still sent with the new token. Phase 6 is done, so all 6 phases are live.
- **Events on the planner (Dec 6):** Winter sports rally (Jan 29), Spirit week kickoff rally (Feb 19), Spirit week wrap-up rally (Feb 26), all at 10:20 with the placeholder goal "No phones" for officers to replace at Kickoff. A spring sports rally on Apr 30 is tentative and not created yet.
- **Club setup:** give members their roles in Roster after they first sign in. New accounts start as Viewers.
- **Planned later, only when asked:** a Game Bank curation page and student game submissions (see the end of this file).
- **Dev setup:** `npm run emulators`, then `node scripts/seedSettings.ts`, `node scripts/devUsers.ts` and `node scripts/importGames.ts` (with the spreadsheet in the folder), then `npm run dev`. In the emulator, Ask the coach uses the real key from Secret Manager and the real model on emulator data, so it costs a cent or two per ask.

## Dec 8, 2026: sign-in fix, handouts, Speed Dating for phones, photos, sign-in times, teams

- **Officer one-pagers** in `docs/handouts/` (Production, Game Masters, Promo): a plain site map, quick tips, each team's workflows and the pep rally countdown, one letter page each. Edit `build.mjs`, run it, then print each HTML to PDF with Chrome headless (`--print-to-pdf --no-pdf-header-footer`).
- **Speed Dating sessions** from testing were deleted (2 sessions, 10 votes), owner's request.
- **Speed Dating on phones:** text a size up everywhere and never shrunk on short screens (the old max-height 680 rule shrank it on every iPhone, because Safari's toolbars leave about 660px). The card leads with "Date N of 5". Cards here read what it is, how to play, how to win, who plays, rules (`GameFace playFirst`, Speed Dating only, owner's choice). "Would this work at a pep rally?" over Revise and Scrap side by side, and a big Keep across the bottom. Each vote says what it means (Run it as is, Good idea needs work, Drop it). The reason screen is a form: the keyboard's Next key moves on and the button scrolls above the keyboard.
- **Sign-in in app browsers:** opened inside the Google app (or Instagram, Snapchat and the like), sign-in now happens on the same page through the pitcrew.club helper, like the home screen app, because a pop-up there can't hand the sign-in back. The Microsoft page students see is the school's own login for GMC accounts, so it stays. A short note under the button says so and points to Safari if it gets stuck (`src/auth/inAppBrowser.ts`).
- **Feedback button on all three main screens:** the pill now floats on Plans, Library and My stuff (`AppShell`), for sponsors, officers and members. It stays off the pages under them (an event, Game Bank, Guide) and off while previewing as a viewer.
- **Kevin, shorter:** like a director giving notes. One or two sentences, 30 words at most, the one thing to fix first, a short flavor line, usually one question of 12 words or fewer, and praise only when earned. Same for Kevin on game cards (`functions/src/prompt.ts`).
- **Example rallies stand out on Plans:** the four April 9 teaching rallies (ids `example-…`) get a white date tile with a dotted navy edge.
- **iPhone check (Dec 8):** 68 of 68 checks passed in Playwright WebKit at 393 x 852 on the emulators, for every role. Playwright comes from `~/Desktop/ICP Course Site/node_modules` (its version matches the WebKit in the user cache). The script stays in the session scratchpad.
- **iPhone testing:** Playwright WebKit (Safari's engine) is installed in the user cache, not the project. Test scripts lived in the session scratchpad: iPhone 13 profile, touch, a shorter viewport for the keyboard, against the emulators.
- **Profile photos:** Edit photo reopens the saved photo where it was cut, and you can zoom back out. Every picked file becomes a plain JPEG first (SVGs drawn at 1024px on white), and the crop is cut from that. Cropping an SVG straight from the file kept only its top-left corner. `photoOriginals/{uid}` (owner only) keeps the larger copy and the crop. Photos saved before today reopen from the small copy, so re-upload once for full quality.
- **Roster:** each person shows "Last sign-in today, 9:40 AM" (or yesterday, or a date). `rosterSignIns` reads it from Firebase Auth for sponsors and officers.
- **Teams:** members pick their own primary team once (Settings, Your team), then ask to switch. Officers and sponsors approve or decline at the top of My stuff (`teamRequests/{uid}`, owner's choice: any officer or sponsor). Officers and sponsors still add second teams in Roster.
- **Waiting for the owner:** a sponsor user-management matrix (bulk roles, teams, roster), reports for officers and sponsors, tasks for meetings (an onboarding checklist), and a rewritten Guide with screenshots. Each is its own session.

## New site icons (Dec 7)

- The owner's favorite badge (navy circle, white PC, gold ring) is now every icon: the browser tab favicon (svg and ico), the iPhone home-screen icon, the PWA icons and the Android maskable icon. It replaces the liquid glass PC tile.
- Each use has its own cut, all in `Brand Kit/v2/logo/`. Checked in mockups of an iPhone home screen, an Android launcher circle, and light and dark browser tabs at real 16 and 32 px.
- Phones keep a home-screen icon until it is removed and added again. Browsers cache favicons for a while.

## Sports filters by season (Dec 7)

- **Seasons:** the Sports tab shows a toggle for each season still to come, with "Now, through Feb 11" or "Starts Feb 16" under its name. The season under way is on by default. Later seasons are off until someone taps them, and one always stays on. Past seasons (Fall) aren't offered. Between seasons, the next one counts as current. Logic in `src/sports/seasons.ts` (tested).
- **Past games:** no longer available. The "Show past games" switch is gone (owner, Dec 7).
- **Where:** Both, Home or Away, with Both by default. The sport list only lists sports in the seasons that are on.
- **Empty list:** when the season's games run out it says so and offers "Show Spring".
- Hand-added games with no season are placed by their date.

## Email the crew (Dec 7)

- **What:** on a meeting, sponsors tap Email the crew. They type an optional note and see the exact email as a preview. Then Send me a test, or Send to N people with a confirm step. Sponsors only (owner, Dec 7).
- **Who gets it:** everyone on the crew (sponsors, officers, members) plus invited people who haven't signed in, once each. Each email greets them by their roster first name ("Sup Jordan,"). Viewers never get it.
- **Design:** approved by the owner on Dec 7. A navy "pit board" top with the time huge in gold, the day and room, and the brand lanes running off the edge. Then the note, the agenda and the button. Gmail-safe: tables, inline styles, system fonts, two PNGs in `public/email/`, no animation. The template is `shared/meetingMail.ts`, shared by the function and the app's preview. The headline says today, tomorrow, the weekday within a week, or the date.
- **Calendar:** the send adds everyone as guests on the meeting's calendar entry with `sendUpdates=none`, so Google sends no email of its own. The entry shows on their calendars with Yes, Maybe and No. The guest list is visible (owner's choice). Calendar updates now use PATCH instead of PUT, so a meeting edit keeps its guests.
- **Sending again:** allowed. The meeting shows "Last sent Dec 7 to 18 people" to sponsors. `sendCount` makes fresh mail ids per send. The app can't write `lastSent` or `sendCount` (rules).
- **7 a.m. reminder:** same design, subject "Today: Team meeting at 3:00 PM", repeating the note from the last send.
- **Replies:** go to the address in Settings, Club emails (`settings/private`, sponsor-only, because `settings/app` is readable by everyone at school). It must be a school address. The note signature ("Coach Weaver" by default) lives there too.
- **Function:** `emailCrew` (callable, modes count, test, send). Tests: `functions/src/meetingMail.test.ts` (emulator), `shared/meetings.test.ts`, `tests/rules/meetings.test.ts`.

## Kevin the Crew Chief (Dec 7)

- **Rename:** the coach is Kevin ("Ask Kevin", "Kevin the Crew Chief") on every screen and in every error. Code names (`askCoach`, `coachNotes`) stay.
- **New voice (owner, Dec 7):** like a relentlessly optimistic small-town coach turned production manager. Folksy metaphors, named pop culture references and his own catchphrases, one flavor line per message. Short, second person, affirming but never gushing or flirty. He never names the show that inspired him. All the old hard rules stay (no answers, no invented content, one hint, reformat-only suggestions).
- **Reply shape:** a new `message` (2 to 3 short sentences) before 0 to 2 questions. Old notes without a message still show their questions.
- **First name:** on about 1 in 5 asks (`nameChance` in `askCoach`) the snapshot carries `asker: "Asker"`. Kevin may use it as a first name and the browser swaps in the asker's first name (`firstName`, or the first word of `displayName`). The real name never reaches the API.
- **Voice test:** 11 prompts now, one with the first name. The last of 3 runs: all hard rules held, a few messages ran a little over 40 words, and named references (Marvel, Rocky) showed up. Tune the voice in `functions/src/prompt.ts`.

## Sports schedule (live since Dec 6)

A read-only Sports tab for everyone signed in, outside the 6 phases. The athletic director updates a Google Sheet, and the owner's agent syncs it daily into the public repo `grannyconger/sports` (`winter.js`, winter basketball for now). The rest of the year comes from that repo's `index.html` season schedule.

- `shared/sports.ts`: reads both files as text and pulls out the JSON. Nothing from that repo runs on our site. Keeps date, sport, game type, opponent, home or away, venue, time and season, checks each one, and swaps in every sport the daily file covers so nothing is listed twice.
- `functions/src/sports.ts` and `sportsSync` in `functions/src/index.ts`: run at 6 a.m. and 3 p.m. Eastern and save `sports/schedule`. If GitHub is down or a file breaks, the last good copy stays and the error is noted on the document.
- `scripts/syncSports.ts` (`npm run sync:sports`, add `--live` for real data): the same sync, once, right now.
- `src/screens/Sports.tsx`: upcoming games grouped by week (Sunday to Saturday), filters for sport and home or away, and a past games switch.
- **Deployed Dec 6:** rules, the `sportsSync` function (first run saved 172 games), and the site. The owner approved deploying before the Dec 8 meeting.
- **To run a sync by hand:** `gcloud scheduler jobs run firebase-schedule-sportsSync-us-central1 --location us-central1 --project pit-crew-planner`, or `node scripts/syncSports.ts --live`.
- **If the agent adds more files** (for example spring sports in their own file), `SPORTS_SOURCE` in `shared/sports.ts` needs the new path.

## Event page flow, borrowed from Planning Center Services (Dec 7, live)

- **Arrows between events:** ‹ › beside the event date step to the previous or next event of the same kind (rallies with rallies, home games with home games), keeping the current tab.
- **Save and next:** a segment in edit mode has Save and next. It saves, closes the card and opens the next segment in show order in edit mode, scrolled below the pinned bar. The last segment doesn't offer it. This keeps the one-card edit surface from CLAUDE.md instead of copying Planning Center's separate item sheet.
- **Five tabs, pinned:** Rehearsal moved inside Run sheet as a Run sheet / Rehearse switch (old `/rehearsal` links still work). Plan, Tasks, Partners, Countdown and Run sheet fit in one row at 390px and stay pinned with the clock while the page scrolls.
- **Sticky fix:** `html, body` used `overflow-x: hidden`, which made body its own scroll box, so the clock strip never actually stuck. It is `overflow-x: clip` now.
- **Next, with the events workflow revision:** series (a template per sport or event kind that fills new events), a link that always opens the next event, and per-event availability for members.

## Hand edits to the sports schedule (Dec 7, live)

- **Who:** officers and sponsors (owner, Dec 7). On the schedule each game has Edit, and there is an Add a game button. Viewers and members see the results but no controls.
- **What:** sport, opponent or meet, date, time, level (JV, Varsity, both), home, away or neutral, the gym, and a status: Scheduled, Canceled, Postponed or Hidden. Canceled games are struck through with a tag. Hidden games show, faded, only to officers and sponsors.
- **Never overwritten:** edits live in `sportsEdits`, apart from `sports/schedule`, which the sync rewrites at 6:00 AM and 3:00 PM (times kept, owner Dec 7). The app lays edits over the synced games (`mergeSchedule` in `src/sports/edits.ts`). An edit finds its game by date, sport, opponent and level, not time, so it still applies after the athletic director changes the time. "Undo my edit" brings back the athletic director's version. Added games stay until deleted.
- **Picker:** the home game picker uses the edited schedule and skips canceled, postponed and hidden games.
- **Rules:** everyone at school reads edits, officers and sponsors write them (`tests/rules/sportsEdits.test.ts`).
- **Edge case:** if the athletic director changes a game's date, opponent or level, the old edit no longer matches and both versions show. Undo the old edit.

## Member invites (Dec 7, live)

- **Invites:** a sponsor pastes school emails under Roster, "Invite club members" ("Name <email>" or bare emails). Each goes to `invites/{lowercase email}`. The first time that person signs in, `onUserCreated` sets the Member claim before creating their record, then deletes the invite. The app refreshes the sign-in when the record's role differs from the claim, so the role applies without signing out.
- **Already signed in:** the Roster skips emails that already have a record and says to change their role in the list. `scripts/inviteMembers.ts` (reads the list from standard input, never a file) makes signed-in Viewers into Members at once and never lowers an officer or sponsor.
- **Privacy:** invites are sponsor-only in the rules (`tests/rules/invites.test.ts`). Emails live only in Firestore, never in the repo.
- **Meeting reminders** also go to invited members who haven't signed in yet.
- **Roster editing (Dec 7):** a sponsor sets each person's first and last name on their roster card (stored as `firstName`, `lastName` and `displayName`). The email shows read only, since it is their school Google sign-in. Invites can be edited before sign-in: first name, last name, email and whether they start as a Member or an Officer. An Officer invite sets `officerUntil` to `settings/app.schoolYearEnd`. The 18 invites loaded on Dec 7 only have a single `name`, which the app splits for display.
- **Owner's list (Dec 7):** 18 club members loaded with the script.

## Team meetings and sign-in text (Dec 7, live)

- **Sign-in screen:** three short lines under the wordmark. Faculty and students sign in with their GMC email to see athletic events. Crew members sign in for plans and club info. "Go Blazers!" is in the display face, in ember. Wording from the owner, lightly edited.
- **Team meetings:** a third choice in New event, "Meeting", for officers and sponsors only. Defaults: "Team meeting", 3:00 PM, Coach Weaver's room. Each one can be changed. The agenda is optional, one item per line, and shows as a numbered list.
- **Stored apart from events** in `meetings/{id}`, because meetings have no segments, countdown, debrief or Ready check. They sit in the Plans list by date with a Columbia tile. Tapping one opens a sheet: everyone in the crew sees the details. Officers and sponsors see Edit and Delete (delete asks first).
- **Privacy:** the rules let members, officers and sponsors read meetings. Viewers can't, and they already couldn't read events. Viewers see the sports schedule only. Rules tests: `tests/rules/meetings.test.ts`.
- **Calendar:** each meeting is an hour-long entry on the shared Pit Crew calendar, with the room as the location and the agenda in the notes (`meetingCalendarSync`). Moving or deleting the meeting moves or deletes the entry. The id is stored as `calendarEventId`, which the rules keep the app from writing.
- **Reminder email:** at 7 a.m. on the day of a meeting, every active sponsor, officer and member gets one email with the time, room and agenda (part of `dailyEmails`). Viewers get none. The mail id includes the date, so a moved meeting is reminded again on its new day and a rerun never sends twice.
- **Away gym addresses (Dec 7):** 31 venues are built in (`KNOWN_ADDRESSES` in `src/sports/maps.ts`), looked up from school and venue sites and NCES. Left out until confirmed: the golf venues named only by school (Blue Ridge, Travelers Rest, Southside Christian, Greenville County), Veritas Academy, Newberry, and the city-only meets (Atlanta, Charleston, Low Country). Medium confidence: MVP (Mountain View Prep), Devenger Pool, Eastside and Greer golf (Greer Golf), USC (Carolina Natatorium). A sponsor's saved address replaces a built-in one.
- **Open Maps** text is ember (`--ember-text`: #c2410c in light, #f0773f in dark, both above 4.5:1).

## Schedule, game picker and directions (Dec 7, live)

- **Ember for home games:** home game date tiles and the Home tag use ember `#c2410c` (white text 5.2:1), a brand colour not used anywhere else. Pep rallies stay gold. Added to `Brand Kit/v2/color/palette.json`.
- **Game picker:** a new home game event picks its game from the sports schedule (`#game-pick`). It fills the date, start time, sport and title ("Girls Basketball VS Landrum"). Games that already have a plan are greyed out. "A game that isn't on the schedule" falls back to a date and time. The event stores `gameKey` (date|sport|opponent|time) so the schedule can link to the plan.
- **VS and @:** home and neutral games read "VS Team", away games "@ Team".
- **JV and varsity:** when the schedule lists "JV & Varsity", it shows "JV 5:00 PM · Varsity 7:30 PM" (owner, Dec 7). A plan made from that game starts at the varsity time, 7:30 PM. The schedule's `team` field is now kept by the sync.
- **Open Maps:** away and neutral games get an Open Maps button with Apple Maps, Google Maps or Waze. Home games never show directions (owner, Dec 7). Sponsors save gym addresses in Settings (`venueAddresses`). Without one, the maps search for "Gym, SC". GMC is built in: 138 West McElhaney Road, Taylors, SC 29687.
- **Last updated:** the schedule footer shows when the sync last ran, in Eastern time.
- **Kevin the Crew Chief** is labelled AI powered on its card, in its sheet and in the Guide.
- **Data note:** the owner says boys at home means girls away. The athletic director's data often lists both at home (Dec 9 vs GTC). The app shows the data as given. Fix it in the AD's sheet.

## Three-button bar, Library and Viewer lockdown (Dec 7, not deployed)

- **Bottom bar** (`src/shell/NavBar.tsx`): Plans (left half) and My stuff (right half) make one bar. Library is a round button raised over the seam, ringed in the page colour. The open half turns Columbia blue, Library turns gold when open.
- **Plans** (`#/events`): the event list, unchanged. Old `#/sports`, `#/roster` and `#/settings` links still work.
- **Library** (`src/screens/Library.tsx`, `src/library/`): Schedule (the Sports screen), Game Bank (search, filters, each game on its own page at `#/library/games/<id>`, browse only), and Guide (layout, roles, countdown, what Ready needs, the clock, energy and coaching principles, with numbers read from Settings).
- **My stuff** (`src/screens/Mine.tsx`): Assignments, Roster (sponsors) and Settings.
- **Viewers see only the sports schedule** (owner's call, Dec 7). No bar, and an Account button for light or dark and sign out. The rules now refuse Viewers events, segments, tasks, partners, rehearsals, milestones, debrief totals, people and games. Only `settings/app` and `sports/` stay open to everyone at school. This changes the roles table in CLAUDE.md. 187 rules tests pass.
- **Sport marks** (`src/sports/SportIcon.tsx`, `sportKinds.ts`): one glyph per sport in the slanted brand tile. Boys teams are cyan, girls teams are navy, and teams for everyone (cross country, swimming) are Columbia blue. Shown on the schedule and on home game cards.
- **Sign-in:** the stacked PIT CREW wordmark (`public/brand/pit-crew-*.svg`, also in `Brand Kit/v2/logo/`). PIT is navy in light mode and white in dark mode.
- **Deploy together:** `firebase deploy --only firestore:rules`, then the Pages workflow. Rules alone would break the old site for Viewers. Only when the owner asks.

## Phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Setup | Done (Dec 6, 2026) | Sign-in tested on an iPhone in Safari with a school account |
| 2. Foundation | Done (Dec 6, 2026) | All 5 features tested on the emulators, then deployed. The owner is the first Sponsor |
| 3. Planning core | Done (Dec 6, 2026) | All 8 features tested on the emulators, then deployed. 159 games imported |
| 4. Rehearsal and after | Built (Dec 6, 2026), not deployed | Rehearsal timer, printable run sheet with lock, debrief. Tested on the emulators |
| 5. AI coach | Done (Dec 6, 2026) | Key in Secret Manager as `ANTHROPIC_API_KEY`. Voice test passed on the hard rules. The owner can keep tuning the voice in `functions/src/prompt.ts` |
| 6. Integrations | Done (Dec 6, 2026) | Email and calendar tested live. Both sign in as the club account with OAuth |

## What exists now

- **Live site:** https://pitcrew.club (GitHub Pages). Sign-in, then Events (empty until Phase 3), Roster (Sponsors) and Settings. Last deployed Dec 6, 2026 (Phase 3).
- **Firebase project:** `pit-crew-planner` in the school's Google Cloud org, on the Blaze plan with a $10 budget alert. Firestore holds `settings/app` (seeded Dec 6) and `users`. The Phase 2 rules are live. Functions `setRole` and `onUserCreated` run on Node 22 in us-central1. Google sign-in is on, and pitcrew.club and www.pitcrew.club are approved sign-in domains.
- **Service account** `pit-crew-calendar` for calendar sync. No key file exists or should ever be downloaded.
- **Code:** a Vite + React + TypeScript app that can be installed to a phone's home screen.
  - `src/auth/useAuth.ts`: Google popup sign-in. It signs out any account outside the school domain.
  - `src/auth/schoolDomain.ts` and its tests: the exact-domain check.
  - `src/components/GoogleMark.tsx`: Google's "G" for the sign-in button.
  - `src/index.css`: the styles and design tokens.

- **Phase 2 (live since Dec 6):**
  - `firestore.rules` and `tests/rules/foundation.test.ts`: the school domain check (read from `settings/app`), roles from the claim, officer terms, and the rules for `users` and `settings/app`. Everything else stays closed until Phase 3. 35 tests.
  - `functions/`: `setRole` (Sponsor only, can't change your own role) and `onUserCreated` (creates a Viewer record, never overwrites one). Role logic tests in `functions/src/roles.test.ts`.
  - `scripts/`: `seedSettings.ts`, `setFirstSponsor.ts`, and `devUsers.ts` (emulators only).
  - `src/lib/permissions.ts`: the roles table as one tested function. `src/shell/`: the tabs, "Preview as viewer", and mode context.
  - Screens: Events (an empty state until Phase 3), Roster (Sponsors only: role changes with a confirm sheet and undo, team picker), Settings (everyone can read it, Sponsors edit one section at a time).

- **Phase 3 (live since Dec 6):**
  - `firestore.rules`: the readiness gate (one check per segment type, none flags, info cap, sponsor override with a reason), events, segments, tasks, coordination, milestones, templates, games and `people`. 173 rules tests in `tests/rules/`.
  - `shared/`: readiness, clock, energy and milestone logic used by both the app and the functions, with tests.
  - `functions/src/planning.ts`: recomputes `missingFields` and the event summary on every segment write, keeps milestones in step with the event date, runs the 6 a.m. milestone status check, mirrors display names into `people`, and deletes an event's subcollections when the event is deleted.
  - Screens: event list, new event sheet (start blank, from a template, or by copying the last event), event page with a sticky clock strip and Plan, Tasks, Partners and Countdown tabs. The Plan tab has segment cards (view and edit in one card, Mark ready with a gaps sheet and jump links, sponsor override, move up and down, copy, delete), the energy arc, the ready check, event details, and Save as a template. A My stuff tab lists your tasks, your team's tasks and your segments across events.
  - `scripts/importGames.ts` (`npm run import:games`): reads `Game Bank Download.xlsx` into `games/` plus `meta/gamesIndex`. The spreadsheet comes from the private Game Bank repo and is git-ignored. 159 of its 163 filled rows are marked done.
  - `scripts/backfillPeople.ts`: fills `people` for accounts that signed in before Phase 3.

## Phase 4 (live since Dec 6)

- **Rehearsal timer** (`src/rehearsal/`): a big timer with a Next button. It survives a reload, saves planned and actual seconds per segment, and marks the Rehearsal milestone done.
- **Run sheet** (`src/runsheet/`): clock times for pep rallies, phases for home games. Prints on one grayscale page. Officers or sponsors lock a signed-off Ready event, which also marks the Lock milestone done. Only a sponsor unlocks it, and it goes back to Ready.
- **Debrief** (`shared/debrief.ts`, `functions/src/debrief.ts`, `src/debrief/DebriefCard.tsx`): a card at the top of the Plan tab once the event ends. It opens when the event ends (start time plus 30 minutes for a rally, the phase boxes or 2 hours for a home game, 3 p.m. if there is no start time). It closes at the end of the "Debrief closes" milestone day. Members answer once through the `submitDebrief` callable function. Everyone sees the count. Averages open to everyone at 3 answers, and the written answers open to members and up.
- **Anonymity choice:** answers are never stored one by one. The function adds scores into sums (`debrief/scores`) and drops written answers at a random place in a list (`debrief/comments`), in the same transaction that writes `debriefSubmissions/{uid}`. A single answer document would share a write time with its submission record, which could tie it to a person. This replaces `debriefAnswers` from the CLAUDE.md data model. Nobody, sponsors included, can list who answered. The day 2 reminder (Phase 6) will read submissions with admin access.

## Phase 5, AI coach (live since Dec 6)

- **Model:** `claude-sonnet-5-5` (named in CLAUDE.md), medium effort, structured JSON output. The server-side refusal fallback (`fallbacks: "default"`) is on, so a rare safety decline retries on another model.
- **Where:** a Coach card on the Plan tab and "Ask the coach" on each segment card, officers and sponsors only. Both open one sheet with an optional question and the notes so far.
- **Privacy** (`shared/coach.ts`): people become "Officer A", "Member B" and so on. Partners become "Teacher A", "Coach A". Roster names typed into any text are swapped for labels. Honoree names and every link are withheld (the coach only learns whether they are filled). A test fails if any name reaches the snapshot. The label-to-name map is stored on the note in Firestore, and the app swaps names back on screen. Names of students who aren't on the roster can't be detected in free text, so officers shouldn't type them outside Honorees.
- **Rules the function enforces, not just the prompt:** 1 to 3 questions. A hint only on the second ask about the same segment (or the whole event) with nothing changed, and only once (`planFingerprint`, `hintAllowed`). Suggestions only reformat words already in an allowed field. Nothing changes the plan until an officer taps Accept, and Accept is blocked if the plan changed since or the run sheet is locked.
- **Cost control:** 30 asks a day for the whole club (`settings/app.coachDailyCap`), counted in `coachUsage/{date}`. A failed call gives the ask back. Every note logs input and output tokens.
- **Check-ins:** the 6 a.m. job writes a coach note on the day each milestone (Kickoff to Lock) comes due, once each. The day after an event, a note asks officers the spec's two questions. That one needs no model call, and officers can type answers.
- **Data model differences:** coach notes store `question`, `questions`, `hint`, `suggestions`, `labels`, `fingerprint` and `target` instead of a `messages[]` list. Post-event answers go in `answers`.
- **Voice test** (the Phase 5 done check), from the `functions` folder after `npm run build`:
  `ANTHROPIC_API_KEY=$(firebase functions:secrets:access ANTHROPIC_API_KEY --project pit-crew-planner) node scripts/voiceTest.mjs`
  10 prompts on a sample event. It checks the rules a computer can check, then prints each reply to read for voice.

## Phase 6, integrations (deployed Dec 6)

- **Calendar sync** (`shared/calendar.ts`, `functions/src/calendar.ts`, `calendarSync`, signed in as the club account): when an event is created or its title, date, start time or phase boxes change, the shared "Pit Crew" calendar gets 7 entries. The event (timed if it has a start time: 30 minutes for a rally, the phase boxes or 2 hours for a home game) and one all-day entry per milestone. The Rehearsal milestone is the rehearsal entry. Entries are updated in place when the date moves and removed when the event is deleted. The ids are saved on the event in `calendarEventIds`, which the rules already keep the app from writing. On the emulators it only logs, so tests never touch the real calendar.
- **Emails** (`shared/reminders.ts`, `functions/src/email.ts`): the jobs only write to `mail`. `sendMail` (`functions/src/sendMail.ts`) sends each one from the club account through Gmail and records `delivery` (sending, sent, or error with the reason) on the document. It sends only to one address at the school domain. Each mail document has a fixed id, and `sendMail` claims a document before sending, so nothing goes out twice. On the emulators it only logs.
  - `dailyEmails`, 7 a.m. every day: one email per person listing tasks due today, in the next 2 days, or overdue. Team tasks go to every member and officer on that team. Milestones go to every active officer. Then the debrief reminder.
  - Debrief reminder: on the "Debrief closes" day, members (and officers whose year has ended) who haven't answered get one email.
  - `mondayStatus`, 7 a.m. Mondays: each sponsor gets every upcoming event marked On track or Behind. Behind means a milestone or task is past due and not done, and the email names each one.
- **Countdown check** (the Phase 6 done check), with the emulators running, from the `functions` folder: `npm run build && node scripts/countdownTest.mjs`. It uses its own emulator project, steps through a rally from 3 days before Kickoff to the day after the debrief closes, prints every email, then runs 21 checks on the emails, sending and the calendar.
- **Known limit:** changing milestone offsets in Settings moves calendar entries only when each event is next edited.

### Phase 6 setup and deploy

Only when the owner asks. Steps 1 to 5 are one-time setup.

1. Turn on the Calendar API: `gcloud services enable calendar-json.googleapis.com --project pit-crew-planner`
2. (Replaced) Sharing the calendar with the service account is blocked by the school. See step 5.
3. Copy the Calendar ID from "Integrate calendar" on the same page, then `firebase functions:secrets:set CALENDAR_ID --project pit-crew-planner` and paste it.
4. (No longer needed) The service account roles granted Dec 6 can be removed later.
5. Gmail sign-in for the club account (done Dec 6). In the Cloud console, Google Auth Platform: an Internal app and a Web application client named `Trigger Email` with the redirect URI `https://developers.google.com/oauthplayground`. In the OAuth Playground, with that client, the scope `https://mail.google.com/` authorized as the club account gives the refresh token. Authorize both scopes together: `https://mail.google.com/ https://www.googleapis.com/auth/calendar.events`, because calendarSync uses the same token. The club account needs "Make changes to events" on the calendar. Then, in Terminal, run `firebase functions:secrets:set` for `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` and `GMAIL_REFRESH_TOKEN` (`--project pit-crew-planner`). If the token ever stops working (for example, the club account's password changes), get a new one in the Playground and set `GMAIL_REFRESH_TOKEN` again.
6. `git push`, then `firebase deploy --only functions` (adds `calendarSync`, `dailyEmails`, `mondayStatus` and `sendMail`). No rules or site changes. The deploy fails if the 3 Gmail secrets don't exist yet.
7. Existing events go on the calendar the next time each one is edited.

### Deploying Phase 5

1. `git push`
2. `firebase deploy --only firestore:rules,functions` (adds `askCoach`, updates `milestoneStatus` with the check-ins and the secret)
3. Run the Pages workflow.

### Deploying Phase 4

Only when the owner asks.

1. `git push`
2. `firebase deploy --only firestore:rules,functions` (adds `submitDebrief`)
3. Run the Pages workflow.

## Deploying Phase 3

Only when the owner asks.

1. `gcloud auth application-default login` (if the sign-in has expired)
2. `firebase deploy --only firestore:rules,firestore:indexes,functions`
3. `node scripts/backfillPeople.ts --live`
4. With `Game Bank Download.xlsx` in the project folder: `node scripts/importGames.ts --live`
5. Run the Pages workflow (Actions > Deploy to pitcrew.club > Run workflow).

Done Dec 6. The first functions deploy failed for the three Firestore triggers with an Eventarc "Permission denied" error, which happens the first time a project uses 2nd gen triggers. Deploying again about 3 minutes later worked.

The indexes in `firestore.indexes.json` let My stuff search tasks and segments across every event. They can take a few minutes to build after the deploy, and My stuff shows nothing until they finish.

## Deploying functions and rules (first time)

Done once for Phase 2 on Dec 6. For a fresh project, or to repeat it: only when the owner asks. The order matters, because the rules read `settings/app` and lock everyone out if it's missing. The first functions deploy can fail with "Repository gcf-artifacts not found". Deploying again fixes it.

1. `gcloud auth application-default login` and `gcloud auth application-default set-quota-project pit-crew-planner`
2. `node scripts/seedSettings.ts --live`
3. `firebase deploy --only functions,firestore:rules`
4. Sign in at pitcrew.club once, then `node scripts/setFirstSponsor.ts <owner email> --live`
5. Run the Pages workflow to publish the new screens.

## Decisions

| Date | Decision | Why |
|---|---|---|
| Dec 5 | Host on GitHub Pages at pitcrew.club from `coachweaver/coachweaver.github.io`. This replaces Firebase Hosting at plan.pitcrew.club | The owner wants the app at the root domain. The old site's files were removed on purpose and live only in git history |
| Dec 5 | Deploys run only by hand (Actions > Deploy to pitcrew.club > Run workflow). Pushing to `main` never deploys | No accidental deploys |
| Dec 5 | Popup sign-in, not redirect | Redirect sign-in breaks in iPhone Safari when the site isn't on Firebase Hosting |
| Dec 5 | The school seal is the home screen icon (white square background) | The club belongs to the school |
| Dec 6 | The sign-in screen uses the "scoreboard" look: Big Shoulders Display for the wordmark and numbers, the system font for everything else, the seal top left, and a rally clock | Chosen from a design review. The owner likes the clock and keeps it for now, though it isn't required on the sign-in page |
| Dec 7 | The AI coach is called the Crew Chief everywhere people see it ("Ask the Chief", "Crew principles"), including its system prompt. Code names stay `askCoach`, `coachNotes`, `coachingPrinciples` | Owner's call. Renaming stored data would need a migration for no gain |
| Dec 7 | The sports schedule shows one soft card per day (all of that day's games together) instead of rows split by lines. The update note moved to the bottom. Changing a filter cross-fades the list (180ms), with no motion on first load | Owner asked for a clearer page and a subtle grouping per day |
| Dec 7 | The sign-in screen has no line of text: the seal, the PIT CREW wordmark and the sign-in button | Owner's call |
| Dec 7 | The rally clock is removed from the sign-in screen, which is now the seal, the PIT CREW wordmark, one line and the sign-in button | Owner's call |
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
| Dec 6 | Names come from a `people` collection: display name, team and role only, no emails, readable by everyone signed in. A function keeps it in step with `users` | Owner chose option A. Viewers can see who owns a segment without seeing the roster's emails |
| Dec 6 | A game segment lists 6 supplies at most | Checking 8 supplies inside the security rules went past Firestore's limit on how much one rule can evaluate |
| Dec 6 | Segments reorder with Move up and Move down buttons, not drag | Buttons are reliable with a thumb and with a keyboard or screen reader. A move changes only `order`, so it skips the gate and officers can move a segment a sponsor overrode |
| Dec 6 | A template keeps segment content but drops dates and people (owners, presenter, setup person, supply bringers). Copying the last event works the same way. Copying a single segment inside an event keeps its people | People change between events. Every copied segment starts Not ready so the gate runs again |
| Dec 6 | Picking a Game Bank game fills in the title, the first 3 steps, the supplies (up to 6) and `gameId`. The segment stays or goes back to Not ready | The bank's games are written for classrooms, so officers still rewrite them for the gym |
| Dec 6 | The Game Bank "fits the minutes" filter is a toggle, on by default | Only 4 of the 159 games run 5 minutes or less. Turning it off shows the rest |
| Dec 6 | Keep every finished Game Bank game, including ones whose notes say they need adapting. Keep the name My stuff | Owner's call. The club will curate the bank at meetings through the year |
| Dec 6 | Event, task and partner deletes are permanent, behind a confirm sheet for events and segments | No archive is in v1 scope |
| Dec 6 | No deploy freeze before events. The 48-hour rule is removed | The owner decided deploys happen whenever the owner asks |
| Dec 6 | Milestone reminders go to every active officer, inside the daily email. Sponsors see milestones in the Monday email | Milestones have no owner in the data model. Owner approved |
| Dec 6 | The calendar ID is stored in Secret Manager as `CALENDAR_ID` | The repo is public. Owner approved |
| Dec 6 | Emails speak as the team ("Here's what we need from you in the next 2 days, by Thursday at 8:00pm"), warm but plain, and end "Thanks, Pit Crew". In emails, due means by 8:00pm that day | Owner's request. Tasks store only a date, so 8:00pm is a wording choice, not a stored time |
| Dec 6 | Our own `sendMail` function sends email with OAuth, not the Trigger Email extension. This changes the spec's email row | Firebase Extensions shut down March 31, 2027, before the school year ends, and the school blocks 2-Step Verification and app passwords on the club account. Owner approved |
| Dec 6 | `calendarSync` signs in as the club account with OAuth, using the Gmail client and one refresh token with both the Gmail and Calendar scopes. The `pit-crew-calendar` service account is no longer used | The school blocks sharing calendars outside the school, and a service account's address is outside it. Owner's call |
| Dec 6 | The countdown check lives in `functions/scripts/` beside the voice test, not `scripts/` | It runs the built function code exactly as deployed |

## Design notes

- **Reviews done:** a design-principles review (sign-in states, touch hover, layout shift, spacing scale) and an unslop pass (direction, type, layout). Both were on the sign-in screen.
- **Tokens:** spacing on a 4px scale. Secondary text is white at 78% (9.8:1 on navy), labels white at 66% (7.3:1). The error message is a solid `#ffe1e1` block with `#8a1010` text (7.9:1). Corners are 4px.
- **Font:** Archivo, SIL Open Font License, from the brand kit. Self-hosted in `public/fonts` as Latin-only variable woff2 files (upright and italic), with the licence beside them. Display text is Archivo at its widest, heavy and italic. Big Shoulders Display was removed.
- **Themes (Dec 6):** light is the default. Dark is slate grey (#16191f page, #20242c cards, owner asked Dec 7), with sky as the accent. Device follows the phone. The choice is per device (localStorage `pitcrew-theme`), set under Settings, You, "Look on this device". `index.html` applies it before the first paint. Every colour is a token at the top of `src/index.css`, with one light set and one dark set. Only the printed run sheet keeps fixed greys.
- **Brand colours in the app:** gold date tiles for pep rallies and sky tiles for home games. Segment number tiles are coloured by type (game cyan, hype gold, recognition sky, info Columbia). Tiles lean at the logo's 18 degrees. Not ready is gold, Ready is cyan, Behind is red. The viewer preview banner is gold. The sign-in screen shows the CREW wordmark, and the app icons are the PC mark.
- **Phase 2 reviews:** charles-design-laws shaped the shell, roster and settings (text-only tabs ordered Events, Roster, Settings, visible role and team chips, one edit card per settings section, "days before" in place of negative offsets). A charles-polish pass added press states, a sliding confirm sheet and toast with reduced-motion fallbacks, and moved Sign out to the bottom of Settings. Every screen was checked at 390 x 844 with no sideways scroll.
- **Rebrand (Dec 6, draft for owner review):** Claude rebuilt the Codex brand kit in `Brand Kit/v2/`. The logo is a heavy italic CREW wordmark with an E made of three lanes, in navy and cyan on white or white and sky on navy. The club is still called Pit Crew in writing. A PC monogram is the small mark (favicon, app icons), with a liquid glass apple touch icon. Type is Archivo only. Tokens live in `Brand Kit/v2/brand.css` and `color/palette.json`. Nothing is mapped into `src/index.css` yet. The kit is not committed.

## Plan tab redesign (Dec 7, live)

- The Plan tab is the run of show. Each list ends in a dashed slot for the next segment, with its number and the minutes left. Tapping it shows the four types, and one tap adds the segment and opens it for editing (the Add a segment sheet is gone). An empty plan opens with the types showing. Home games get a slot per part of the game.
- The goals sit under the event title. "Ask the Chief" is a link beside Run of show. The Crew Chief card shows only with a fresh check-in or post-event questions. The Ready check shows only when there is something to do. Event details and Save as a template fold under one row at the bottom.

## Demo pep rally (Dec 7)

- `scripts/demoRally.ts` builds a finished "Demo pep rally" (Jan 15, 2027, six Ready segments filling 26 minutes, the live show length, owned by the first sponsor) for showing the app at club meetings. Run it with `--live` for the real app and `--remove --live` to delete it.
- Events with `demo: true` stay off the shared calendar and out of every email, and show a Demo label. Only scripts can set or clear the flag (rules test in `foundation.test.ts`).

## How tasks and the debrief work (explained to the owner Dec 7)

**Tasks.** Assigning a task never touches anyone's calendar. There's no calendar invite and no Google Task. The task lives in the app (the event's Tasks tab and the owner's My stuff, Assignments). The 7 a.m. `dailyEmails` job sends each person one email listing every task due within 2 days or overdue. A task given to a team reminds every member and officer on that team. Only the shared Pit Crew calendar gets entries: events, rehearsals, milestones and meetings, never tasks. Why: invites or edits to personal calendars are intrusive and hard to keep in sync, the school blocks some calendar sharing, and Google Tasks can't write to another person's list without each student connecting their account. Note: only people who have signed in at least once can be picked as owners. Not checked in code: whether invited members show in the picker before they sign in.

Ideas offered, not built (owner to decide):
1. Email the owner right away when a task is assigned, as well as the 7 a.m. reminder. Recommended, since it keeps names private.
2. Put task due dates on the shared calendar (for example "Due: Bring the rope (student name)"). Simple, but it puts student names where more people can see them.

**Debrief.** This is the club's feedback loop after each event. It's open for 2 days after the event ends, and members answer once. It asks three 1 to 5 ratings: crowd energy (the spec's main success measure, meant to rise across the semester), how ready they felt (is the planning system working), and how smooth the transitions were (is the run of show tight). It also asks two written questions: which segment landed best and why, and the first thing to change. Answers are anonymous even to sponsors (submissions are stored apart from answers), results stay hidden until 3 answers are in, and Viewers see averages only. The results are not sent to the Crew Chief, which runs its own post-event check-in with officers.

Ideas offered, not built (owner to decide):
1. Show crowd energy across events, so the semester trend is visible.
2. Give the Crew Chief the debrief averages and written answers when officers plan the next event. This needs a privacy check: the written answers must contain no names before they go to the AI.

## Open questions for the owner

1. The app now uses the v2 brand colours, font and icons (not deployed, not committed). Review it in light and dark before the next deploy.
2. The home game time boxes per sport (Basketball, Football, Soccer, Volleyball) are guesses. Sponsors should check them in Settings.

## Planned later (owner, Dec 6)

Not part of any phase yet. Build only when the owner asks.

- **Game Bank curation page** in the club member view: go through the bank at meetings, remove games the club will never use, and tweak the rest (as in the original briefing).
- **Game submissions:** students and club members submit new games, which get reviewed and added to the permanent bank.
- **Watch out:** `scripts/importGames.ts` replaces every game from the spreadsheet and removes games not marked done. Once games are edited in the app, the import must stop overwriting them (or be retired) before it runs again.

## Sports: game cards and short filters (Dec 7, 2026)

- Each game is now a card with a coloured header, from the owner's reference card adapted to the brand: ember for home games, navy for away, the sport's mark as a large faint watermark on the logo's lean, a Home or Away pill and the sport in bold white Archivo. Two cards a row on a phone.
- When a game has somewhere to go, the whole header is the link: "Plan →" opens the Pit Crew plan, "Maps ↗" opens directions to an away gym. The body holds the matchup, the day, the times (JV and Varsity on their own lines), the venue and Edit.
- Filters fold into two 44px rows (about 96px, down from about 230): season chips ("✓ Winter now", "+ Spring Feb 16"), then the sport menu beside Both, Home and Away. The labels are hidden from sight but kept for screen readers.

### Pit board cards (Dec 7, 2026, owner's answers)

- JV and Varsity against the same team on the same night share one card (`combineLevels` in `src/sports/weeks.ts`), JV first. Editors get "Edit JV" and "Edit Varsity".
- One row per day: the day's games sit side by side, and a single game fills the row. A new day starts a new row under a slanted day name.
- Header colour by team: deep cyan #0073AA for girls (plain cyan is too light for white text), navy for boys (swapped Dec 7 at the owner's request, sport icons too), Columbia for teams of everyone. Home is an ember tag, Away an outlined one.
- The start time is read first: gold italic numbers on a dark pit board plate, sized to the card. Then the opponent, then the gym.
- The logo's three lanes run under each header. Directions is a filled button (navy in light, sky in dark). Home games with a plan get a gold "Pit Crew plan" button instead.

## Dock: Columbia and gold when selected (Dec 7, 2026)

- Plans, Library and My stuff are white when not selected. Selected: a navy pill with a short gold lane under the label, or a navy Library disc in a gold ring, like the app icon. (A Columbia fill with a gold edge was tried first and dropped: gold on Columbia is Lc 9, so the edge blurred. Gold on navy is Lc 60.)

## Sports: current season only, for now (Dec 7, 2026)

- The Winter and Spring chips are gone. The page shows only the season under way, and the filters are one row: the sport menu and Both, Home or Away. When winter ends, spring takes its place by itself, because between seasons the next one counts as current. The chips are in git history (commit before this one) if they come back.

### Colour pass on the game cards (Dec 7, 2026)

- Home tag is white with ember words: ember on the boys cyan header had no lightness step (Lc 0, 158 degrees apart), so its edge shimmered.
- The pit board is one solid deep navy #05225A on every card. The old see-through board turned a different blue on each header.
- Gold is only on the times. The Pit Crew plan button is navy like Directions.
- Teams of everyone get a navy header like the others, so no light card breaks a row of dark ones.
- JV and Varsity labels are white on the board (Lc 104).

## Game day themes and entry fees (Dec 7, 2026, fee replaced by Buy tickets on Dec 9)

- Officers and sponsors already edit and add games (rules: isEditor). The edit sheet is now four parts, each marked with a slanted lane in its own colour: The game (navy), Where (cyan), Game day theme (gold, on a soft gold panel because it covers the whole day: theme, description and entry fee) and Status (grey).
- Theme and its description live in `sportsDays/{YYYY-MM-DD}` (`theme` up to 40, `themeNote` up to 300). One theme per date: saving it from any game updates every game that day, boys and girls alike. Clearing the theme deletes the doc. The sheet says how many games it shows on.
- Entry fee is shared by the day too (`sportsDays.fee`, up to 20), so it shows on the boys and girls games alike. Cleaned on blur: "5" and "$5.00" become "$5", "0" and "free" become "Free". A day doc needs a theme or a fee.
- Cards list place (pin), theme (gold flag) and fee (ticket) under the opponent. Each line shows only when it has a value. A theme with a description has an info mark. Tapping it opens a dark bubble under it, in place, so a narrow card can't cut it off. Tap again, tap anywhere else or press Escape to close it.
- Placeholders across the app are lighter (#8E9BB6, dark #7B8494) and italic, so an example never reads as a filled-in value. The game sheet examples start with "e.g." ("e.g. Camo out", "e.g. $5 or Free").

## Accent palette and segment type identity (Dec 7, 2026)

- Eight accents in `src/index.css`, picked as OKLCH peers so white text passes on every fill: green, teal, pink, purple, orange, olive, indigo, magenta. Each has a fill, a tint (L 0.955) and an ink (L 0.42, for text on the tint), with toned-down dark theme tints and inks.
- Segment types own a colour and a glyph everywhere: game green with a die, hype pink with a megaphone, recognition purple with a star, info teal with an "i" (`src/segments/TypeIcon.tsx`). A `.t-{type}` class sets `--tc`, `--tc-tint` and `--tc-ink` for any part to read.
- Plan tab: cards wear a tinted header, a coloured lane tile and a type tag; the open card keeps a type stripe. The minutes bar splits into one coloured piece per segment (red when over). Energy arc dots take their segment's colour, with a type key.
- Segment form is grouped: The basics, The crowd, the type's own details in a panel washed in its tint, and Hand-off. Placeholders read as examples.
- Type picker tiles are tinted with the type's glyph. Run sheet rows have a type stripe and a coloured type word with its glyph; print stays grayscale-safe (word and glyph, grey rule).
- Tasks show the linked segment as a type tag, and team-owned tasks a team tag: Production indigo, Game Masters orange, Promo magenta. Partner cards carry a stripe for the ask: grey not asked, gold asked, cyan confirmed.
- Colours can change later in the tokens alone (owner: "we can change colors later").

## Game Bank replaced, and Pep Rally Speed Dating (Dec 7, 2026)

- The Game Bank is now the 68 short game cards from `games.json` (owner: "Replace with the 68"). `scripts/importGames.ts <path to games.json> [--live]` writes `games/{id}`, the sponsor-only `gameSources/{id}` (year, original Google Doc, edit note) and `meta/gamesIndex`, and removes everything else. games.json stays out of this public repo because its doc links are private.
- Cards read in one order everywhere (`GameFace`): the one-liner, a Holiday tag, who plays, how to win, how to play, rules. The Library list searches and filters All, Any time or Holiday. The picker fills title, steps, win condition, players and `gameId`, and the segment stays Not ready.
- Speed Dating follows `SPEC (1).md`. Hosts are sponsors only (owner). Players open `#/speed` (anyone at school, viewers included), wait in the lobby, then play rounds of 5 blind dates: Keep, Revise or Scrap, with an optional reason picker after Revise and Scrap. Keys 1, 2, 3 and Enter work on a computer. The round ends on Meet your dates. No timer on phones, only "You've reviewed X% of the games".
- Dealing is balanced in the `speedDeal` callable, inside a transaction so deals happen one at a time: least-reviewed unseen games first, counting 3-minute reservations, ties broken at random. A test simulates 20 players over 7 minutes and keeps every game within 2 reviews of the lowest. An open round comes back on refresh or in a second tab.
- Votes are created by the player directly, one per player per game (the id is uid_gameId), and are checked by the rules against the player's own deal and position. They wait in localStorage until the server has them, with a "Saving…" note, so a vote cast offline or before a refresh still lands. No votes after the session ends.
- Sessions: a sponsor opens one in Library, Speed dating (length is a setting, 7 by default), shares the link, and taps Start, stamped with server time. At time up no new rounds start, and End now shows without a confirm 2 minutes later (with a confirm before that). `speedPlayerJoined` keeps the lobby count.
- Room screen at `#/speed/room` (sponsors): time left, players, reviews, games with 3+ reviews and a 68-tile coverage grid. Never per-game results.
- Results (sponsors, live, one session or every session): a card per game, a table on wide screens, with reviews, a Keep, Revise and Scrap bar, verdict (Keep or Scrap at 60%, else Revise, Needs more votes under 3), top reasons and notes. Sort, filter by verdict, open a game for its card, source and every vote, and overrule the verdict (`gameVerdicts`). Votes CSV and summary CSV.

## Teams, Who's Who and profile photos (Dec 7, 2026)

- People can be on more than one team. `users.teams[]` holds the list (up to 3). `team` stays as the first one so older code and emails keep working.
- Officers set teams for club members from the roster. Roles, names, titles and invites stay sponsor-only (owner's answer: "Teams only").
- Sponsors can give anyone a short title (40 characters), like "Hype captain".
- Who's Who (Library) lists sponsors, officers and members with photo, title, grade and team tags, filterable by team.
- Profile photos are small JPEGs (256 px) stored in Firestore at `photos/{uid}`, not Firebase Storage, so student data stays in Firestore. Only club members read them.
- iPhone home screen app: sign-in now uses a same-page redirect through a sign-in helper hosted on pitcrew.club (`public/__/auth/`). Needs the OAuth redirect URI and the `VITE_FIREBASE_AUTH_DOMAIN` repo variable changed by the owner before it takes effect.
- Fixed Dec 8: once the helper was switched on, sign-in downloaded files named `handler` and `iframe`, because GitHub Pages sends files with no ending as downloads. Each helper page is now a folder with an `index.html` (`public/__/auth/handler/`, `public/__/auth/iframe/`). GitHub Pages redirects `/handler` to `/handler/` and keeps the details in the address. A test keeps every file in `public/` with an ending. The app lives at `www.pitcrew.club`, so sign-in settings use the `www` address. The handler page removes the folder slash from its own address before the sign-in code runs, because the code sends that address to Google, which allows only `https://www.pitcrew.club/__/auth/handler` (added to the Firebase OAuth client's redirect URIs by the owner, Dec 8).

## Settings redone, and "Members can edit plans" (Dec 7, 2026)

- Settings now opens on you: photo (add, change, remove), name, title and teams, grade, then the look. Sign out sits alone at the bottom.
- Sponsors get a Club group: the "Members can edit plans" switch, school year and Kevin, club emails and crew principles. Event rules are one grouped list of rows that open in place, each showing its current value.
- "Members can edit plans" (`settings/app.membersCanEdit`, off by default). When on, members can write events, segments, tasks, partners, rehearsals and milestones, and mark segments Ready (the gate still applies). Sign-off, gate overrides, deleting events, Kevin, meetings, templates, sports edits and the roster stay with officers and sponsors. Rules use `canPlan()`. The app uses a new `leadCrew` action for the officer-only screens.

## Game Bank: crew games, upvotes, use history and Kevin (Dec 7, 2026)

- Holiday games are gone from the bank (the import leaves out any game with `seasonal` set), and so is the holiday filter.
- Add a game: anyone in the club, whatever the "Members can edit plans" switch says. Required: name, one-liner, how you win, who plays, 2 to 3 steps, 1 to 3 rules. Optional: up to 3 Instagram, YouTube or TikTok links, and notes. Saved in `crewGames/crew-…` as a draft. Officers and sponsors approve it, edit it, send it back to drafts or delete it. The writer edits or deletes their own draft until it's approved.
- Upvotes: one per person per game, in `upvotes/{uid}` (a list of game ids), tallied in the browser. Sort by A to Z, Upvotes or Uses, and filter to "Only my upvotes".
- Use history: counted on its own from game segments (`gameId`) in events dated before today (demo events left out), via a collection group index on `segments.gameId`. Officers and sponsors log older rallies in `gameUses/`.
- Ask Kevin on the game form: the `gameCoach` callable function. Any club member can ask (an owner decision for this feature; plan coaching stays officers and sponsors). It shares the daily cap, sends only the card's words and the crew principles (no names, notes or links), and logs tokens to `gameCoachLog/`. Suggestions only reformat, shown as Accept or Reject on the form, and nothing saves until Save.

## Playbook (Dec 7, 2026)

- A Library page for everything that used to live on sticky notes: ideas, themes, chants, notes and links (`playbook/`). Anyone in the club adds. The writer, officers and sponsors edit and delete. Search, and filter by kind.
- Archive: fills itself from past events (not demo) and past game-day themes (`sportsDays`), grouped by school year (August to July). Nothing to log by hand.

## Library home and My stuff header (Dec 7, 2026)

- `#/library` is now a home screen: a large sports schedule card with the next game (and the next home game when that's a different one, plus the day's theme), then large tiles for the Game Bank, Playbook, Who's Who and Guide, and Speed dating for sponsors. The tab row is gone. Each section has its own title and a "‹ Library" back link. The schedule moved to `#/library/schedule`. Viewers still see only the schedule.
- My stuff always opens on a header: "N to do" with what's overdue, or "You're all caught up" with how many you finished. Below it is an Up next card for the next event, with its countdown.

## Scoreboard redesign: Library home, game cards, Speed Dating (Dec 8, 2026)

The owner said the Library home looked AI-made and every part of a game card looked the same. Direction: every screen reads like the gym scoreboard, one big thing you'd see from the bleachers and the rest in small print. The logo's slant marks numbered steps and progress, nowhere else.

- Library home: the next game is a navy scoreboard (opponent big, then Day, Time and Where cells, Where in ember for home games). Game Bank and Playbook lead with their count. Who's Who, Guide and Speed dating are a short list. The coloured tiles are gone.
- Game card (Library, picker, Speed Dating): who plays as a tag, How to win as the one gold panel with a trophy, steps numbered on slanted markers, rules under an ember heading. Reels are rows with a play mark and ↗, notes sit in a quiet well, and Delete sits on its own row.
- Speed Dating on phones: five slanted marks show the round and fill with each vote's colour, the lobby leads with the player count and shows the three votes, the reason screen asks "Why scrap it?" or "What needs work?" with Next right under it, and progress is a bar.
- Game pages no longer link to the original Google Docs, which students can't open (owner, Dec 8).
- Sign-in runs through www.pitcrew.club (repo variable switched Dec 8 after the owner added the redirect URI).

## Energy economics and example rallies (Dec 8, 2026)

For the Dec 8 team meeting the owner removed the old demo rally (`events/demo-rally`). In its place, `scripts/exampleRallies.ts` builds a model rally and three bad ones (announcement sandwich, spectator show, wall of noise) as demo events on Apr 9, 2027, each also saved as a template. Kevin's prompt now carries the crew's version of the owner's energy economics research, for plans and game cards alike. The guide is `docs/energy-economics.md`. Possible next step: warnings the app can't raise yet, like a game whose crowd role is "watch" or a transition with no music, movement or MC line.

Polish pass (Dec 8): three or more quiet or info segments in a row now give one warning naming them all, demo events drop the "In N days" countdown, the run sheet facts start at the time column on phones (about 15% shorter), the run sheet says Hype, and a single supply shows no ×1.

## Crew feedback (Dec 8, 2026)

A small Feedback pill sits in the bottom corner of My stuff for members, officers and sponsors (not viewers). It opens a sheet: Bug, Idea or Feedback, a text box, Send. It goes to `feedback/` with the sender's uid (named, owner's choice), and sponsors see it under "Crew feedback" on My stuff, newest first, with Mark done. No email (owner's choice). Rules: crew create their own with status new, only sponsors read, mark done or delete, nobody edits the words. At the start of each session Claude runs `node scripts/feedback.ts --live`, which prints open items with the sender's role only and saves nothing.

## Sponsor shown-as names and photo cropping (Dec 8, 2026)

Sponsors can have a "Shown as" name (users.shownAs, for example "Coach Weaver" or "Ms. Meyers"). The club sees it in place of first and last, and Kevin, the people mirror and meeting emails greet them by it. It's set in Roster (name editor, sponsors only) or on an invite. Invites can now start someone as a Sponsor. Profile photos open a cropper after picking: drag to move, pinch, slider or wheel to zoom, arrow keys and +/- on a keyboard, with a round frame showing what the crew sees. Who's Who already showed team tags. No one on the live roster had a team yet (Dec 8), so officers set them in Roster.

## Buy tickets replaces the entry fee (Dec 9, 2026)

Owner's call: every game card that isn't canceled has a "Buy tickets ↗" button that opens the school's GoFan page in a new tab (one link for every game, kept as `TICKETS_URL` in `src/screens/Sports.tsx`). It sits under Directions or Pit Crew plan as an outlined button, and is the main filled button when a card has nothing else. The entry fee field, its display on cards, `feeText` and `sportsDays.fee` are gone. Rules now allow only `theme` (required, up to 40), `themeNote`, `editedBy` and `editedAt` on a day doc. Old day docs that still hold a fee are ignored. Old fee-only days show nothing.

Done Dec 9: the open schedule, below.

## Open sports schedule, no sign-in (Dec 9, 2026)

Owner's call: pitcrew.club opens straight to the sports schedule for anyone, with no sign-in. The top bar says "Sports" with a "Crew sign in" button that opens the sign-in screen (seal, wordmark, two lines, Sign in with Google, and a "Sports schedule" link back). The sign-in screen also shows after a failed sign-in and for `#/speed`, since Speed Dating needs a name. Signing out lands on the public schedule.
- Rules: `sports`, `sportsEdits` and `sportsDays` are readable by anyone (`if true`). Writes are unchanged. Settings, people, events and everything else still need sign-in, and the rules tests check that.
- `src/shell/PublicShell.tsx` draws the schedule as a viewer with `guest` on (ModeContext). Visitors skip reading `settings/app`, so their Directions use the built-in addresses in `src/sports/maps.ts`, not a sponsor's saved ones. Officers' `editedBy` uids on schedule edits are readable by anyone (uids, no names).
- Signed-in viewers (school accounts not on the crew) still see the same schedule with the Account button.
- CLAUDE.md and the spec now describe visitors.
