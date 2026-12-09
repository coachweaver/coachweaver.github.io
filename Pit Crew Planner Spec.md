# Pit Crew Planner Spec

Draft as of December 5, 2026. Owner: Brian Weaver (Coach Weaver), Pit Crew sponsor.

## 1. Goal

Pit Crew Planner helps officers plan pep rallies and home game events weeks ahead, so the crowd gets an energetic show instead of an information download.

Past rallies were planned the night before with little rehearsal. Sponsors want students to own the planning, but students have never run a rally, and teachers lack the time to coach them. The app closes that loop. It sets the pace, checks the plan, and asks the coaching questions a sponsor would ask.

Pit Crew (Central Spirit) has about 15 students in grades 9 to 12 and runs 3 pep rallies per semester.

Success looks like this:

- Every segment is Ready 7 days before the event
- Every pep rally gets at least one full rehearsal
- Member debrief scores for crowd energy rise across the semester
- Sponsors spend their time coaching instead of chasing

## 2. Users and roles

| Role | Who | Can do |
|---|---|---|
| Sponsor | Brian and co-sponsor | Everything. Assign roles, change settings, unlock a locked run sheet, override the readiness gate with a written reason, give final sign-off on an event |
| Officer | Club officers | Create and edit any event, segment, task, and coordination item. Use the AI coach. Run rehearsals |
| Member | Club members on the roster | View mode. Submit the debrief. Mark their own tasks done |
| Viewer | Anyone else with a school Google account (teachers, admin) | View mode only. See averaged debrief scores |
| Visitor (no sign-in, added Dec 9, 2026) | Anyone at pitcrew.club | The sports schedule only, with game-day themes and Buy tickets. A "Crew sign in" button leads to sign-in |

- Sign-in is Google only, school domain only. Other domains are blocked.
- Everyone uses one link. Edit controls appear only for Sponsors and Officers.
- Editors get a "Preview as viewer" toggle to see exactly what teachers see.
- Sponsors add members by school email.
- Role changes use a confirm sheet ("Make Jordan an officer? They can edit event plans.") with undo.
- A badge next to each name shows who has edit access.
- Officer roles expire at the end of each school year, with a carry-over option.

## 3. Event model

Two event types: **Pep rally** and **Home game**. The structure has three levels: Event, Segments, Tasks.

### Pep rally clock

- Total length is 30 minutes.
- 3 minutes are locked logistics blocks: arrival and seating at the start, dismissal at the end.
- 27 minutes are show time.
- A sticky summary strip shows progress, for example "22 of 27 min used, 4 of 7 segments ready."
- When segments run over 27 minutes, the strip turns red, and the event can't be marked Ready.

### Home game timing

- Segments are grouped into phases: Pregame, Breaks, Halftime, Postgame.
- Each phase has a time box set per event. Default time boxes per sport live in Settings.
- There is no 27-minute clock. Each phase shows its own minutes used vs. its time box.

### Segment types and required fields

Every segment requires these universal fields:

- Title
- Owner
- Minutes
- Energy rating from 1 to 5
- Crowd role (watch, cheer, or play), plus one line on what the crowd does
- Transition line into the next segment

Each type adds its own required fields:

| Type | Added required fields |
|---|---|
| Game | How to play in 3 steps or fewer. Win condition in one sentence. Players (how many and how they're picked). Supplies with who brings each, or "none needed." Song, or "no music." Who handles setup and reset |
| Hype or performance | Who performs. Song or media link, or "none." The cue that starts it |
| Recognition | Who is recognized. Link to the name list. Who presents. Walk-up music, or "no music" |
| Info | Speaker. Key message in one sentence. Maximum 2 minutes |

The explicit "none" options matter. They separate "we decided nothing is needed" from "nobody filled this in."

### Countdown milestones

| Milestone | Pep rally | Home game | What must be true |
|---|---|---|---|
| Kickoff | 21 days before | 10 days before | Theme set. 1 to 3 event goals written. Segments outlined with owners |
| Drafts | 14 days before | 7 days before | Every segment has its universal fields. Outside asks sent |
| Ready | 7 days before | 4 days before | Every segment Ready. Clock fits. Outside partners confirmed |
| Rehearsal | 3 days before | 2 days before (walkthrough) | One full run on the rehearsal timer |
| Lock | 1 day before | 1 day before | Final run sheet locked and printed. Only a sponsor can unlock |
| Debrief closes | 2 days after | 2 days after | Members have answered |

- Milestone statuses: Upcoming, Due, Behind, Done.
- Segment statuses: Not ready, Ready, Locked.
- Every status word is sentence case. Nothing is in all caps.

## 4. v1 features

| # | Feature | What it does |
|---|---|---|
| 1 | Countdown planner | Builds milestones backward from the event date. Behind items turn red |
| 2 | Event clock and summary strip | Tracks minutes used vs. available and segments ready vs. total |
| 3 | Segment cards by type | One card per segment with type-specific required fields. Drag to reorder |
| 4 | Readiness gate | Each card shows a filled ratio ("3 of 5 required"). Tapping "Mark ready" with gaps opens a sheet listing each missing field with a jump link. Emptying a field later drops the segment back to Not ready. Enforced in database rules, not just the screen |
| 5 | Energy arc | Draws a curve from each segment's 1 to 5 energy rating. Warns on: opening at 2 or below, two Info segments in a row, two segments at 2 or below in a row, closing below 4. Warning rules are tunable in Settings |
| 6 | Coordination list | Per event: each outside partner (another club, teacher, coach, team, admin, custodial, AV), what we need, an ask-by date, and status (Not asked, Asked, Confirmed) |
| 7 | Tasks and My stuff | Each task has an owner (an officer or a team: Production, Game Masters, Promo), a due date, a size (small, medium, large), and an optional linked segment. My stuff shows only your own items. No leaderboard |
| 8 | Games library picker | Searches the Game Bank (1,074 games) by energy, minutes, player count, and prep effort. Picking a game pre-fills a Game segment, which still has to pass the gate |
| 9 | AI coach | See section 5 |
| 10 | Rehearsal run | Phone run sheet with a big timer and a Next button. Logs actual times and shows planned vs. actual |
| 11 | Printable run sheet | One page, grayscale-safe, for rehearsal and event day |
| 12 | Debrief | See below |
| 13 | Edit and view modes | View mode has no edit buttons anywhere. Editors can preview as viewer |
| 14 | Templates and copy | Save an event as a template, copy the last event, or copy one segment in a single tap |
| 15 | Settings | One screen for defaults by event type: clock, logistics blocks, info cap, milestone offsets, required fields, energy warning rules, home game phase boxes, coaching principles |
| 16 | Teaching empty states | Each screen opens with 1 to 2 sentences on what it's for and one first action |

### Debrief

- Every member answers once per event.
- It opens when the event ends and closes after 2 days.
- Anyone who hasn't answered gets one reminder email on day 2.
- Answers are anonymous to everyone, including sponsors.
- The app tracks who has submitted separately from the answers, so reminders still work.
- Results stay hidden until at least 3 members answer.

Quant questions, each on a 1 to 5 scale:

1. How high was the crowd's energy?
2. How ready did you feel for your part?
3. How smooth were the transitions between segments?

Qual questions:

1. Which segment landed best, and why?
2. What's the first thing you'd change next time?

The coach also asks officers two questions in a post-event check-in: "What slowed our planning down?" and "What should next event's planners do differently?"

### Mobile rules

- Edit mode is mobile-first.
- Nothing scrolls sideways at 390px wide.
- Tables become stacked cards on a phone.
- Owners are assigned with a type-ahead picker.
- Tap targets are at least 44px.

## 5. AI coach

**Voice:** an older student mentor. Casual, warm, and peer-to-peer, like a senior who has run rallies before. Its reasoning always starts from the event's goals and Pit Crew's coaching principles.

**Core move:** it asks questions first. After 2 tries with no progress on the same gap, it gives one hint. It never gives the answer.

**Pushback rises with the countdown:**

- Kickoff: curious and open.
- Drafts: names gaps plainly.
- Ready and after: firm. It names what will fail on event day.

**It always thinks about:**

- Energy economics: what each segment adds or drains, and the order.
- Flow and transitions, so there's no dead air.
- The whole event: prep, setup and reset, and coordination with other clubs, teachers, coaches, teams, and admin well before the day.

**It may** reformat officers' own words to meet style, format, and organization rules. For example, it can split "how to play" into 3 steps or cut an info message down to one sentence. Each change shows as a suggestion the officer accepts or rejects. It never adds new ideas beyond a single hint.

**When it runs:**

- Automatically at each milestone, as a check-in note on the event.
- On demand, from "Ask the coach" on any event or segment.
- After each event, in a check-in with officers.

**Who uses it:** officers and sponsors only.

**Guardrails:**

- Student names are swapped for role labels before anything is sent to the AI.
- It never writes to the plan unless an officer accepts the change.
- A daily call cap and a monthly spend limit control cost.

**Coaching principles (draft, sponsor-editable in Settings):**

1. The crowd is part of the show, not an audience for announcements.
2. Every segment earns or spends energy. Order matters.
3. Every handoff is planned. No dead air.
4. Plan early, rehearse once, lock the day before.
5. No one is surprised. Partners hear from us well before the day.
6. Everyone can join in. Games and words are safe and kind to every student.

## 6. Connected apps and stack

| Piece | Choice | Notes |
|---|---|---|
| Front end | React + Vite + TypeScript | Installable web app (add to home screen). Mobile-first |
| Hosting | Firebase Hosting at plan.pitcrew.club | The domain is already owned |
| Sign-in | Firebase Auth with Google | Limited to the school domain |
| Database | Firestore | Roles stored as custom claims |
| Server code | Cloud Functions | Runs the coach, emails, calendar sync, and scheduled checks. Needs the Blaze plan, with a $10 budget alert |
| AI coach | Claude API through a Cloud Function | API key kept in Secret Manager |
| Calendar | A shared "Pit Crew" Google Calendar | A service account gets edit access. Creates events for each event day, rehearsal, and milestone |
| Email | Firebase Trigger Email extension through school Workspace SMTP, sent from a club account | Owners get one 7 a.m. email when a task or milestone is due in 2 days or overdue. Sponsors get a Monday status email. Members get the debrief reminder |
| Drive | Links only, no uploads | Checks that each link is a Google Drive or Docs URL |
| Games | One-time import from Game Bank Download.xlsx | Editors can add games in the app afterward |

## 7. Out of scope for v1

- Live show control (now/next screen, audio cue board)
- File uploads (links only)
- An archive of past scripts
- Club values
- Event types beyond pep rallies and home games
- Google Classroom
- Leaderboards or points
- A native mobile app

## 8. Build phases

1. **Setup.** Create the Firebase project in the school's Google Cloud org. Turn on Blaze with a budget alert. Point the domain. Create the club SMTP account, the shared calendar, and the service account. *Done when a test student signs in on an iPhone in Safari.*
2. **Foundation.** Build auth, roles, the roster, settings, the app shell, edit and view modes, and preview as viewer. *Done when each role sees the right controls and the rules tests pass.*
3. **Planning core.** Build events, segments, the readiness gate, the clock, the energy arc, the countdown, tasks, My stuff, coordination, templates, and the games import and picker. *Done when a real pep rally is planned end to end on a phone, and the rules tests cover every way a Ready write should fail.*
4. **Rehearsal and after.** Build the rehearsal timer, the printable run sheet, and the debrief. *Done when a full rehearsal is logged and debrief results appear after 3 answers.*
5. **AI coach.** Build the function, prompts, milestone check-ins, and accept-to-apply reformatting. *Done when the coach passes a 10-prompt voice test on a real event.*
6. **Integrations.** Build calendar sync, emails, and reminders. *Done when one full countdown sends the right emails and calendar events.*

## 9. Decisions made for review

- **No archive.** The archive form approved it, but your coach answer said to ignore it completely. The later answer wins.
- **Home game timing** uses phases and a shorter countdown.
- **Logistics:** the 3 minutes cover arrival, seating, and dismissal. Admin announcements are an Info segment inside the show.
- **Event goals:** 1 to 3 are required at Kickoff, so the coach has goals to reason from.
- **Coaching principles** are a draft, and sponsors can edit them in Settings.
- **Coordination list** was added based on your coach answer.
- **Members** can mark their own tasks done.
- **Any officer** can edit any segment.
- **Debrief results** stay hidden until at least 3 members answer.
- **Stack:** React, Vite, Firebase, and the plan.pitcrew.club subdomain.
- **Email** goes through the Trigger Email extension and Workspace SMTP.
- **Success measures** in section 1 are proposed.
