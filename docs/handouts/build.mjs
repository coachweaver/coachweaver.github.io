// Officer one-pagers: one printable letter page per team. Run: node docs/handouts/build.mjs
// Writes an HTML page per team next to this file. make-pdfs.sh turns them into PDFs with Chrome.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

const teams = [
  {
    slug: 'production',
    name: 'Production',
    color: '#4d57b7',
    tint: '#eaefff',
    ink: '#3b4391',
    job: 'Sound, music, mics and the run of show.',
    flows: [
      ['Build the show order', 'Open the event, then <b>Plan</b>. Use <b>Add a segment</b> for each part of the show, and <b>Move up</b> to change the order. The strip at the top turns red if the segments run over 27 minutes.'],
      ['Set the energy', 'Give every segment an energy score from 1 to 5. Open at 3 or higher, close at 4 or higher, and never put two quiet ones (2 or lower) in a row. The plan warns you.'],
      ['Line up the music', 'Every Game segment needs a song link, or tick <b>No song</b>. Every Hype segment needs performers, a media link (or <b>No media</b>) and a start cue, the moment it begins.'],
      ['Rehearse with the timer', 'About 3 days out: <b>Run sheet</b>, then <b>Rehearsal</b>, then <b>Start rehearsal</b>. Tap through each segment. It shows which ones ran long.'],
      ['Lock and print', 'The day before: <b>Run sheet</b>, then <b>Lock run sheet</b>, then print it. Only a sponsor can unlock it, so check it first.'],
      ['Ask for gear early', 'Mics, speakers, the gym: <b>Partners</b>, then <b>Add a partner</b> (AV, custodial). Set an ask-by date and move it from Not asked to Asked to Confirmed.'],
    ],
  },
  {
    slug: 'game-masters',
    name: 'Game Masters',
    color: '#b25900',
    tint: '#ffecdd',
    ink: '#7d3600',
    job: 'Run the games: setup, rules and reset.',
    flows: [
      ['Find a game', '<b>Library</b>, then <b>Game Bank</b>. Search or filter, and open a card to see who plays, how to win, the steps and the rules.'],
      ['Put it in the plan', 'Open the event, then <b>Plan</b>. Add a Game segment, tap <b>Edit</b>, then <b>Pick from the Game Bank</b>. It fills the title, steps, win condition and players for you.'],
      ['Finish the Game segment', 'Up to 3 how-to-play steps, the win condition, players, supplies (item, how many, who brings it) or <b>No supplies</b>, a song or <b>No song</b>, and who handles setup and reset.'],
      ['Turn supplies into tasks', 'For anything to buy, borrow or make: <b>Tasks</b>, then <b>Add task</b>. Make Game Masters the owner, add a due date, and link it to the segment.'],
      ['Mark it ready', 'When "X of Y required" is full, tap <b>Mark ready</b>. If something is missing, the app lists it and jumps you to it.'],
      ['Grow the Game Bank', '<b>Add a game</b> in the Game Bank. It waits in Drafts until an officer approves it. Upvote the ones you like, and vote in Speed Dating when a sponsor opens a session.'],
    ],
  },
  {
    slug: 'promo',
    name: 'Promo',
    color: '#9939a0',
    tint: '#fbeafc',
    ink: '#74257a',
    job: 'Posters, posts and getting the word out.',
    flows: [
      ['Know what is coming', '<b>Library</b> opens on the next game. Tap through to the full <b>Sports schedule</b> for every game, home game and game-day theme.'],
      ['Start from the theme', 'Each event has a theme and 1 to 3 goals at the top of its <b>Plan</b>. Build every poster and post around them.'],
      ['Collect ideas', '<b>Library</b>, then <b>Playbook</b>, holds ideas, themes, chants, notes and links from past events. Use <b>Add to the Playbook</b> when you find a good one.'],
      ['Plan your promo tasks', 'Open the event, then <b>Tasks</b>, then <b>Add task</b> for each poster, post or announcement. Make Promo the owner and set the due date before the event\'s Ready date.'],
      ['Get approvals in time', 'Posters, morning announcements, other clubs: <b>Partners</b>, then <b>Add a partner</b>. Set an ask-by date and move it from Not asked to Asked to Confirmed.'],
      ['Check your list', 'Open <b>My stuff</b> each day. Everything owned by you or by Promo shows there. Tap the box when it\'s done.'],
    ],
  },
]

const tips = [
  ['Get the app', 'Open <b>pitcrew.club</b>. Sign in with your school Google account. On iPhone, tap Share, then <b>Add to Home Screen</b>.'],
  ['Start with My stuff', 'It lists every task and segment with your name or your team\'s name on it.'],
  ['Edit or view', 'Cards open in view mode. Tap <b>Edit</b> to change them and <b>Done</b> to save.'],
  ['Add a task', 'Event, then <b>Tasks</b>, then <b>Add task</b>. Pick an owner (a person or a whole team), a due date and a size: S, M or L.'],
  ['Mark ready', 'A segment can be Ready only when "X of Y required" is full. The app lists what\'s missing.'],
  ['Stuck?', 'Tap <b>Ask Kevin</b> on a plan. Kevin the Crew Chief is the club\'s AI coach. He asks good questions, but the ideas are yours.'],
  ['Something broken?', '<b>My stuff</b>, then <b>Feedback</b>. Coach Weaver reads every one.'],
]

const countdown = [
  ['Kickoff', '3 weeks before'],
  ['Drafts', '2 weeks'],
  ['Ready', '1 week'],
  ['Rehearsal', '3 days'],
  ['Lock', '1 day'],
  ['Debrief', '2 days after'],
]

const page = (t) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pit Crew: ${t.name} officer one-pager</title>
<style>
@font-face { font-family: 'Archivo'; src: url('../../public/fonts/Archivo.woff2') format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: 'Archivo'; src: url('../../public/fonts/Archivo-Italic.woff2') format('woff2'); font-weight: 100 900; font-style: italic; font-stretch: 62% 125%; }
@page { size: letter; margin: 0.4in 0.45in; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Archivo', Arial, sans-serif; font-size: 10pt; line-height: 1.32; color: #0b1a33; }
b { font-weight: 700; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding-bottom: 8px; border-bottom: 3px solid #073383; }
.kicker { margin: 0; font-size: 8.5pt; font-weight: 700; letter-spacing: 0.02em; color: #44506a; }
h1 { margin: 2px 0 0; font-style: italic; font-weight: 800; font-stretch: 112%; font-size: 25pt; line-height: 1; color: #073383; }
h1 .team { color: ${t.ink}; }
.job { margin: 4px 0 0; font-size: 11pt; font-weight: 600; color: #0b1a33; }
.badge { flex: none; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 50%; background: #073383; box-shadow: inset 0 0 0 3px #fdb03b; color: #fff; font-style: italic; font-weight: 900; font-size: 19pt; }
h2 { margin: 0 0 6px; font-style: italic; font-weight: 800; font-stretch: 110%; font-size: 13pt; line-height: 1.1; color: #073383; }
h2 small { font-style: normal; font-weight: 600; font-stretch: 100%; font-size: 9pt; color: #44506a; }
.top { display: grid; grid-template-columns: 1.12fr 1fr; gap: 18px; margin-top: 12px; }
/* The site map: the phone's bottom bar, drawn, with what lives under each button. */
.map-intro { margin: 0 0 8px; color: #2c3a55; }
.dock { display: grid; grid-template-columns: 1fr 1.1fr 1fr; gap: 6px; }
.dock .btn { display: grid; place-items: center; padding: 6px 4px; border-radius: 10px; background: #073383; color: #fff; font-weight: 800; font-size: 10.5pt; }
.dock .btn.hub { background: #fdb03b; color: #031c4e; border-radius: 999px; }
.dock .btn span { font-size: 7.5pt; font-weight: 600; opacity: 0.9; }
.dock ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 3px; }
.dock li { padding: 3px 6px; border-left: 3px solid #c9d3e6; font-size: 8.8pt; line-height: 1.25; }
.dock li b { display: block; font-size: 9pt; }
.event-tabs { margin-top: 9px; padding: 7px 9px; border-radius: 8px; background: #f1f4fa; font-size: 8.8pt; }
.event-tabs p { margin: 0 0 4px; font-weight: 700; }
.chips { display: flex; flex-wrap: wrap; gap: 4px; }
.chips span { padding: 1px 7px; border-radius: 999px; background: #fff; border: 1px solid #b9c4db; font-weight: 600; }
.tips { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
.tips li { font-size: 9.2pt; line-height: 1.28; }
.tips li > b:first-child { color: #073383; }
.team-box { margin-top: 13px; padding: 10px 12px 11px; border-radius: 10px; background: ${t.tint}; border: 2px solid ${t.color}; }
.team-box h2 { color: ${t.ink}; }
.flows { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; counter-reset: f; }
.flows li { display: grid; grid-template-columns: 24px 1fr; gap: 8px; counter-increment: f; font-size: 9.4pt; line-height: 1.3; }
.flows li::before { content: counter(f); display: grid; place-items: center; width: 22px; height: 20px; margin-top: 1px; border-radius: 4px; background: ${t.color}; color: #fff; font-weight: 800; font-size: 9pt; transform: skewX(-18deg); }
.flows strong { display: block; font-size: 10pt; color: #0b1a33; }
.bottom { display: grid; grid-template-columns: 1.25fr 1fr; gap: 18px; margin-top: 12px; }
.count { display: grid; grid-template-columns: repeat(6, 1fr); gap: 3px; }
.count div { padding: 5px 4px; border-radius: 6px; background: #f1f4fa; text-align: center; font-size: 8.2pt; line-height: 1.2; }
.count div b { display: block; font-size: 9pt; color: #073383; }
.count div:last-child { background: #fff4df; }
.note { margin: 5px 0 0; font-size: 8.6pt; color: #2c3a55; }
.powers { margin: 0; padding-left: 16px; font-size: 9pt; line-height: 1.3; }
.powers li { margin-bottom: 2px; }
.foot { margin-top: 10px; padding-top: 6px; border-top: 1px solid #c9d3e6; display: flex; justify-content: space-between; font-size: 8.5pt; color: #44506a; }
</style>
</head>
<body>
<header class="head">
  <div>
    <p class="kicker">PIT CREW PLANNER · OFFICER ONE-PAGER</p>
    <h1><span class="team">${t.name}</span> officer</h1>
    <p class="job">${t.job}</p>
  </div>
  <div class="badge" aria-hidden="true">PC</div>
</header>

<div class="top">
  <section>
    <h2>Find your way <small>the site map</small></h2>
    <p class="map-intro">The app has <b>3 buttons</b> at the bottom of the screen. Everything lives under one of them.</p>
    <div class="dock">
      <div>
        <div class="btn">Plans<span>left</span></div>
        <ul>
          <li><b>Every event</b>Pep rallies, home games and team meetings</li>
          <li><b>Tap one to open it</b>See the tabs below</li>
        </ul>
      </div>
      <div>
        <div class="btn hub">Library<span>middle</span></div>
        <ul>
          <li><b>Sports schedule</b>Every game, next one first</li>
          <li><b>Game Bank</b>Every game the crew can run</li>
          <li><b>Playbook</b>Ideas, themes, chants</li>
          <li><b>Who's Who · Guide</b>The crew, and how it works</li>
        </ul>
      </div>
      <div>
        <div class="btn">My stuff<span>right</span></div>
        <ul>
          <li><b>Your list</b>Your tasks and segments</li>
          <li><b>Roster</b>Put members on teams</li>
          <li><b>Settings</b>Photo, name, look, sign out</li>
          <li><b>Feedback</b>Send a bug or idea</li>
        </ul>
      </div>
    </div>
    <div class="event-tabs">
      <p>Inside an event, 5 tabs across the top:</p>
      <div class="chips"><span>Plan: the show, segment by segment</span><span>Tasks</span><span>Partners: who we need to ask</span><span>Countdown</span><span>Run sheet + Rehearsal</span></div>
    </div>
  </section>

  <section>
    <h2>Quick tips</h2>
    <ul class="tips">
      ${tips.map(([h, b]) => `<li><b>${/[?.]$/.test(h) ? h : h + "."}</b> ${b}</li>`).join('\n      ')}
    </ul>
  </section>
</div>

<section class="team-box">
  <h2>Your ${t.name} workflows</h2>
  <ol class="flows">
    ${t.flows.map(([h, b]) => `<li><div><strong>${h}</strong>${b}</div></li>`).join('\n    ')}
  </ol>
</section>

<div class="bottom">
  <section>
    <h2>Pep rally countdown</h2>
    <div class="count">
      ${countdown.map(([h, w]) => `<div><b>${h}</b>${w}</div>`).join('\n      ')}
    </div>
    <p class="note">A rally is 30 minutes, with 27 for the show. Home games use shorter countdowns. Every date is on the event's <b>Countdown</b> tab.</p>
  </section>
  <section>
    <h2>Only officers can</h2>
    <ul class="powers">
      <li>Create and edit events, segments, tasks and partners</li>
      <li>Mark segments Ready and use Ask Kevin</li>
      <li>Approve crew games and put members on teams</li>
    </ul>
  </section>
</div>

<footer class="foot"><span>pitcrew.club</span><span>Questions? Ask Coach Weaver, or send Feedback from My stuff.</span></footer>
</body>
</html>
`

for (const t of teams) {
  writeFileSync(join(here, `officer-${t.slug}.html`), page(t))
  console.log(`wrote officer-${t.slug}.html`)
}
