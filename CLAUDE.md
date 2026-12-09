# CLAUDE.md: Pit Crew Planner

Build context for Claude Code. The full product spec is `Pit Crew Planner Spec.md`. If this file and the spec disagree, ask before building. Phase status, decisions and open questions live in `docs/PROGRESS.md`: read it at the start of each session and update it when a phase, decision or design choice changes. Also at the start of each session, run `node scripts/feedback.ts --live` and tell the owner about any open crew feedback (bugs, ideas, notes sent from the Feedback button on Plans, Library and My stuff). It prints roles, never names, and saves nothing. This repo is public, so keep private details (calendar IDs, emails, billing) out of committed files.

## What this is

A mobile-first web app where a high school spirit club (Pit Crew, about 15 students) plans pep rallies and home game events weeks ahead. Officers plan on their phones. Anyone else, signed in or not, sees only the sports schedule (no sign-in needed since Dec 9, 2026). A readiness gate, a countdown, and an AI coach replace night-before planning.

The owner is a teacher who builds with AI agents. Explain choices in plain language, keep the code simple, and do one feature per session.

## Stack

- React + Vite + TypeScript, installable PWA (standalone manifest)
- Hosting: GitHub Pages at pitcrew.club, from the repo `coachweaver/coachweaver.github.io` (decided Dec 5, 2026, replaces Firebase Hosting at plan.pitcrew.club). A GitHub Actions workflow builds and deploys, and it runs only when started by hand (`workflow_dispatch`). Pushing to `main` never deploys by itself, so start the workflow after each push. The Firebase web config comes from repo variables at build time.
- Firebase: Auth (Google, popup sign-in), Firestore, Cloud Functions (Node 22, TypeScript), Secret Manager. Project `pit-crew-planner` in the school's Google Cloud org
- Email: our own `sendMail` Cloud Function sends each `mail` document from the club Gmail account, signed in with OAuth (secrets `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`). This replaced the Trigger Email extension on Dec 6, 2026, because Firebase Extensions shut down March 31, 2027 and the school blocks app passwords
- Google Calendar API signed in as the club account with OAuth (the same client and refresh token as email, with the Calendar scope), on the shared "Pit Crew" calendar. The school blocks sharing calendars with a service account
- Anthropic API (Claude) called only from Cloud Functions
- Testing: Vitest for logic, @firebase/rules-unit-testing against the emulator for security rules
- Always develop against the Firebase Local Emulator Suite. Never test against production data.

## Roles

Stored as Firebase custom claims (`role`), set only by a Sponsor-callable function. Sign-in is allowed only for the school domain (`settings/app.schoolDomain`). A signed-in user with no claim is a Viewer. Visitors who don't sign in see the public sports schedule (`sports`, `sportsEdits`, `sportsDays` are readable by anyone) with a "Crew sign in" button, and nothing else. Speed Dating still needs sign-in.

| Action | Sponsor | Officer | Member | Viewer |
|---|---|---|---|---|
| View events, segments, run sheet, countdown | yes | yes | yes | no |
| View the sports schedule (visitors too, no sign-in) | yes | yes | yes | yes |
| Create and edit events, segments, tasks, coordination | yes | yes | no | no |
| Mark a segment Ready (gate applies) | yes | yes | no | no |
| Override the gate (written reason required) | yes | no | no | no |
| Final sign-off on an event, unlock a locked run sheet | yes | no | no | no |
| Mark own task done | yes | yes | yes | no |
| Submit debrief | no | no | yes | no |
| See debrief results | yes | yes | yes | no |
| Use AI coach | yes | yes | no | no |
| Ask Kevin about a game card | yes | yes | yes | no |
| Add a game (draft), add to the Playbook, upvote games | yes | yes | yes | no |
| Approve crew games, log past game uses | yes | yes | no | no |
| Set teams (several per person) | yes | yes | no | no |
| Send feedback about the app (named) | yes | yes | yes | no |
| Read crew feedback, mark it done | yes | no | no | no |
| Assign roles, edit settings, manage roster | yes | no | no | no |

Officer edit access applies to every segment, not only their own. A sponsor can turn on `settings/app.membersCanEdit` ("Members can edit plans", off by default): members then create and edit plans and mark Ready like officers (rules `canPlan()`, app `editPlan`), but never sign off, override, delete events, use Kevin on plans, or touch the roster, sports edits or templates (app `leadCrew`). People can be on up to 3 teams (`users.teams[]`, with `team` kept as the first). Officer roles expire on `settings/app.schoolYearEnd` unless carried over.

## Data model (Firestore)

```
settings/app
  schoolDomain, schoolYearEnd, coachDailyCap, coachingPrinciples[],
  eventTypes: {
    pepRally: { totalMin: 30, logisticsBlocks: [{name, min}], showMin: 27,
                milestoneOffsets: {kickoff:-21, drafts:-14, ready:-7, rehearsal:-3, lock:-1, debriefClose:2} },
    homeGame: { phases: [Pregame, Breaks, Halftime, Postgame], phaseDefaultsBySport: {...},
                milestoneOffsets: {kickoff:-10, drafts:-7, ready:-4, rehearsal:-2, lock:-1, debriefClose:2} }
  },
  infoCapMin: 2,
  energyRules: { openMin: 3, closeMin: 4, lowThreshold: 2 },
  requiredFields: { universal: [...], game: [...], hype: [...], recognition: [...], info: [...] }

users/{uid}
  displayName, firstName, lastName, shownAs (sponsors: "Coach Weaver", shown in place of first
  and last, and used to greet them), email, role (mirror of claim), team (Production | Game Masters | Promo | null),
  onRoster, officerUntil, active

events/{eventId}
  type (pepRally | homeGame), title, date, startTime, theme, goals[] (1 to 3),
  sport (homeGame only), phaseBoxes {phase: min} (homeGame only),
  status (Planning | Ready | Locked | Done), signedOffBy, signedOffAt,
  calendarEventIds {}, summary { minutesUsed, segmentsReady, segmentsTotal }

events/{eventId}/segments/{segId}
  order, phase (homeGame only), type (game | hype | recognition | info),
  title, ownerUid, minutes, energy (1-5), crowdRole (watch | cheer | play), crowdAction, transitionOut,
  // game
  howToPlay[] (max 3), winCondition, players, supplies[{item, qty, bringerUid}], suppliesNone,
  songLink, songNone, setupResetOwnerUid, gameId,
  // hype
  performers, mediaLink, mediaNone, startCue,
  // recognition
  honorees, nameListLink, presenterUid, walkupLink, walkupNone,
  // info
  speaker, keyMessage,
  status (notReady | ready | locked), missingFields[], overrideReason, readyBy, readyAt,
  rehearsalActualSec

events/{eventId}/tasks/{taskId}
  title, ownerUid | ownerTeam, dueAt, size (S | M | L), segmentId, done, doneBy, doneAt

events/{eventId}/coordination/{id}
  partner, partnerType (club | teacher | coach | team | admin | custodial | av),
  need, askBy, status (notAsked | asked | confirmed)

events/{eventId}/milestones/{key}
  key, dueDate, status (upcoming | due | behind | done), doneAt

events/{eventId}/rehearsals/{id}
  startedAt, endedAt, segmentTimes [{segId, plannedSec, actualSec}]

events/{eventId}/debriefSubmissions/{uid}     // who submitted, no answers
  submittedAt
events/{eventId}/debriefAnswers/{autoId}       // answers, no uid
  q1, q2, q3 (1-5), best, change, createdAt

events/{eventId}/coachNotes/{id}
  trigger (milestone | onDemand | postEvent), segmentId, askedBy,
  messages[], suggestions[{field, before, after, status}], inputTokens, outputTokens, createdAt

meetings/{id}      title, date, startTime (default 15:00), place (default Coach Weaver's room), agenda,
                   createdBy, createdAt. Crew reads, Officers and Sponsors write, Viewers never see them
templates/{id}     name, type, segments[] snapshot, no dates
photos/{uid}       data (256px JPEG data URL, ≤60k chars), updatedAt. Profile photos, kept in Firestore,
                   cropped and zoomed on the phone before saving
photoOriginals/{uid} data (JPEG data URL up to 1024px, ≤900k chars), crop {x, y, side}, updatedAt. The
                   copy a photo was cut from, so Edit photo can reopen it. Private to its owner
crewGames/{crew-…} title, oneLiner, howToWin, whoPlays, howToPlay[2-3], rules[1-3], links[≤3 reels], notes,
                   status (draft | approved), createdBy, approvedBy. Games the crew adds
upvotes/{uid}      games[] (game ids). Tallied in the browser
gameUses/{id}      gameId, date, note, addedBy. Past uses logged by hand (newer ones come from past events)
playbook/{id}      kind (idea | theme | chant | note | link), title, details, link, createdBy. The archive
                   of past events and game-day themes is built in the browser, not stored
games/{gameId}     imported from Game Bank (see below)
feedback/{id}      kind (bug | idea | feedback), text (≤2000), status (new | done), createdBy, createdAt,
                   doneBy, doneAt. Sent from the Feedback button on Plans, Library and My stuff, read by sponsors
mail/{id}          written by functions, sent by sendMail (delivery: {state, error})
```

## Readiness gate (the core feature)

Enforce it in three layers. Write the rules tests first.

1. **UI.** Each card shows "X of Y required." "Mark ready" with gaps opens a sheet listing each missing field with a jump link.
2. **Security rules.** Any write that sets `status` to `ready` must pass the required-field checks for that segment's type. Rules can't loop over a dynamic list, so write one function per type with the checks hardcoded. The "none" flags count as filled (`suppliesNone`, `songNone`, `mediaNone`, `walkupNone`). Only a Sponsor can write `ready` with an `overrideReason` and missing fields. Any update that empties a required field must also set `status` to `notReady`. Info segments over `infoCapMin` can't be Ready.
3. **Function.** `onWrite` recomputes `missingFields` and the event `summary`.

Universal required fields: title, ownerUid, minutes > 0, energy 1 to 5, crowdRole, crowdAction, transitionOut.

| Type | Also required |
|---|---|
| game | howToPlay (1 to 3 items), winCondition, players, supplies or suppliesNone, songLink or songNone, setupResetOwnerUid |
| hype | performers, mediaLink or mediaNone, startCue |
| recognition | honorees, nameListLink, presenterUid, walkupLink or walkupNone |
| info | speaker, keyMessage, minutes <= infoCapMin |

An event can't be Ready while any segment is Not ready or the clock is over.

## Timing and energy logic

Keep these as pure, unit-tested functions in `src/lib/`.

- **Pep rally:** sum of segment minutes must be <= `showMin` (27). Logistics blocks are fixed and not editable per event.
- **Home game:** segment minutes per phase must be <= that phase's box.
- **Energy warnings:** first segment energy < `openMin`. Last segment energy < `closeMin`. Two Info segments in a row. Two segments in a row at or below `lowThreshold`.
- **Milestones:** dates = event date + offsets. Status is computed daily by a scheduled function. Behind means past due and not done.

## Games import

One-time script `scripts/importGames.ts` reads `Game Bank Download.xlsx` (sheet "Games", 1,074 rows) into `games/`. Keep only rows where `status` is `done`.

| Column | Field |
|---|---|
| docId | id |
| title, url, hook, summary, category | same names |
| playersMin, playersMax, durationMin, setupMin | numbers |
| energy (low, medium, high), groupFormat, prepEffort | same names |
| materials, supplies, setupSteps, instructions, rules, variations, teacherTips | text, split on newlines into arrays where it fits |
| notes | notes (show to editors, since some games need review for fit) |

The picker filters by energy, `durationMin` <= segment minutes, players, and prepEffort. Picking a game pre-fills title, howToPlay (first 3 instruction lines), supplies, and `gameId`, and leaves the segment Not ready.

## Debrief

- Opens when the event ends and closes after 2 days.
- Write the submission record and the answer doc in one transaction from a callable function, so there's no uid on any answer.
- Members can't read other answers until there are at least 3. Viewers see averages only.
- A scheduled function emails non-submitters once on day 2.

## Emails (sendMail)

- **Owners:** one 7 a.m. email when a task or milestone is due within 2 days or overdue. Batch everything into one email per person per day.
- **Sponsors:** Monday 7 a.m. status email listing each upcoming event as On track or Behind, with what is behind.
- **Members:** the debrief reminder.
- **Meetings:** sponsors send a designed email to the whole crew (plus invited people) from the meeting, with a personal note, and everyone is added as a guest on the calendar entry. The 7 a.m. reminder on the day uses the same design. Replies go to the sponsor-only `settings/private.replyTo`.
- Use the school's time zone: America/New_York.

## Calendar sync

On event create or date change, upsert calendar events for the event, the rehearsal, and each milestone on the shared calendar. Store the ids on the event. Delete them on event delete.

## AI coach (called "Kevin the Crew Chief" in the app)

On screen, in errors and in the system prompt the coach is Kevin, the Crew Chief ("Ask Kevin", "Kevin the Crew Chief"), and coaching principles are "crew principles". Kevin is "he" in UI copy. Code names (`askCoach`, `coachNotes`, `coachingPrinciples`) stay. Sports coaches in Partners are still "Coach".

- Runs only in a callable Cloud Function. The key lives in Secret Manager. Model: `claude-sonnet-5-5`.
- Check the caller's role (Officer or Sponsor), the daily cap, and log tokens to `coachNotes`.
- **Snapshot sent to the model:** event type, date, days until, current milestone, goals, the coaching principles, all segments with fields and `missingFields`, clock and energy warnings, open and overdue tasks, and coordination items.
- Replace every person with a role label ("Officer A", "Game Masters team"). Map labels back to names in the browser. Never send emails or real names.
- **Output is structured JSON:** `{ message: string, questions: [...] (0 to 2), hint?: string, suggestions?: [{segmentId, field, after}] }`. The message is a short acknowledgement or nudge (2 to 3 sentences).
- **First name, rarely:** on about 1 in 5 on-demand asks the snapshot carries `asker: "Asker"`. Kevin may write that word as the officer's first name and the browser swaps the real first name in. The name itself never goes to the API.
- **Suggestions are reformatting only.** Show them as accept or reject. Never write them to the plan without an officer tapping Accept.
- **Triggers:** a scheduled check-in note at each milestone, "Ask the coach" on demand, and the post-event officer check-in.
- Hints unlock only after 2 on-demand asks on the same segment or gap with no change to the fields. Track that in `coachNotes`.

### System prompt

The live prompt is `functions/src/prompt.ts`. Voice (owner, Dec 7, 2026): Kevin is like a relentlessly optimistic small-town football coach who became a production manager. He is curious, not judgmental, humble, honest, and playful, with folksy metaphors, named pop culture references and his own optimistic catchphrases. Each message has one flavor line. He talks in second person and affirms briefly, never gushing, flattering or flirting. He never names or quotes the TV show that inspired him. Unchanged rules: tie everything to the goals and crew principles, never give answers or invent content, one hint only when unlocked, reformat-only suggestions, push harder as the event gets closer, 9th grade reading level, no emojis.

Coaching principles live in `settings/app.coachingPrinciples` and are sponsor-editable. Seed them with the 6 drafts in the spec.

## UI rules

- Mobile-first. Test every screen at 390 x 844. Nothing scrolls sideways.
- Tables become stacked cards under 640px. Tap targets are at least 44px.
- One edit surface: a card with a mode toggle, not separate edit pages. View mode renders no edit buttons at all.
- Status words in sentence case only (Not ready, Ready, Locked, Upcoming, Due, Behind, Done). No ALL CAPS anywhere.
- Owners are assigned with a type-ahead picker.
- Role changes and gate overrides use a confirm sheet. Role changes get an undo toast.
- Every empty state has 1 to 2 sentences on what the screen is for and one first action.
- The printable run sheet fits one page and is grayscale-safe.
- No em dashes or semicolons in UI copy.

## Out of scope for v1

Live show control, file uploads (except profile photos), an archive of past scripts (the Playbook archive lists past events and themes only), club values, event types beyond pep rallies, home games and team meetings, Google Classroom, leaderboards or points, and a native app. Don't build these. Don't add stubs for them.

## Build order

Follow the 6 phases in the spec. One phase at a time, one feature per session. Commit, push and deploy after each working feature. Before each phase, list the files you will touch and wait for approval.

## Guardrails

- After each working edit, commit, push to `main` and deploy what changed (rules, functions, the Pages workflow) without asking. Tests and the build must pass first. Owner's standing request, Dec 7, 2026.
- Never commit secrets, service account keys, or `.env` files.
- Never store student data outside Firestore. Never send student names or emails to the Anthropic API.
- If a rule or requirement is unclear, ask instead of guessing.
