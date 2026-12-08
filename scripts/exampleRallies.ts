// Four example pep rallies for teaching energy economics at a club meeting: one model rally to copy,
// and three bad ones, each bad in a different way. Each one is a demo event, so it stays off the
// shared calendar and out of every email, and it's saved as a template too, so a real rally can
// start from the model. Running it again replaces them. Owners are the first sponsor.
//
// It uses the app's readiness check, so bundle it before running:
//   npx esbuild scripts/exampleRallies.ts --bundle --platform=node --format=esm --packages=external --outfile=scripts/.examples.mjs
// Emulators:     node scripts/.examples.mjs
// Real project:  node scripts/.examples.mjs --live
// Remove them:   node scripts/.examples.mjs --remove [--live]
// Delete scripts/.examples.mjs afterwards. The guide is docs/energy-economics.md.
import { FieldValue } from 'firebase-admin/firestore'
import type { Segment } from '../shared/types.ts'
import { missingFields } from '../shared/readiness.ts'
import { snapshotSegments } from '../src/templates/templateLogic.ts'
import { db } from './adminApp.ts'

type Seg = Omit<Segment, 'order' | 'status'>
type Example = { id: string; title: string; template: string; theme: string; goals: string[]; segments: Seg[] }

const DATE = '2027-04-09' // a Friday with no testing, after spring SLCs
const GOALS = ['Every class gets loud at least twice', 'End louder than we started']

const relay: Seg = {
  type: 'game', title: 'Class relay', minutes: 6, energy: 5, crowdRole: 'play',
  crowdAction: 'Chant your runner’s class name for every leg',
  howToPlay: ['Four volunteers per class line up at their cone', 'Each runner takes the baton to half court and back', 'Hand off to the next runner in your class'],
  winCondition: 'First class with all four runners back wins', players: '4 volunteers per class',
  supplies: [{ item: 'Batons', qty: 4, bringerUid: '' }, { item: 'Cones', qty: 4, bringerUid: '' }], songNone: true,
  transitionOut: 'Music plays while Pit Crew pulls the cones and the MC calls the winter teams',
}

const EXAMPLES: Example[] = [
  {
    id: 'example-model',
    title: 'Model pep rally',
    template: 'Model pep rally',
    theme: 'Blue out',
    goals: GOALS,
    segments: [
      {
        type: 'hype', title: 'Roll call opener', minutes: 2, energy: 5, crowdRole: 'cheer',
        crowdAction: 'Each class answers the roll call, louder every round',
        performers: 'MC, with a Pit Crew leader in front of each class', mediaNone: true,
        startCue: 'Walk-in song cuts and the MC is already at center court',
        transitionOut: 'MC points to the relay lanes as the beat drops',
      },
      relay,
      {
        type: 'recognition', title: 'Winter teams walk out', minutes: 3, energy: 3, crowdRole: 'cheer',
        crowdAction: 'Stand and clap as each team walks out', honorees: 'Winter sports teams', walkupNone: true,
        transitionOut: 'MC calls the two teachers and two students who signed up',
      },
      {
        type: 'game', title: 'Teachers vs students free throws', minutes: 5, energy: 4, crowdRole: 'cheer',
        crowdAction: 'Pick a side and count every make out loud',
        howToPlay: ['Two teachers and two students who signed up take turns', 'Each shooter gets three free throws', 'The crowd counts every make out loud'],
        winCondition: 'The side with the most makes after three rounds', players: '2 teachers and 2 students who signed up',
        supplies: [{ item: 'Basketballs', qty: 2, bringerUid: '' }], songNone: true,
        transitionOut: 'The speaker is already at the mic when the last shot falls',
      },
      {
        type: 'info', title: 'Spirit Week in 30 seconds', minutes: 1, energy: 3, crowdRole: 'watch',
        crowdAction: 'Look at the screen for the dress-up days', speaker: 'One student speaker',
        keyMessage: 'Spirit Week dress-up days are on the screen and the hallway posters.',
        transitionOut: 'MC splits the gym into class sections for the noise battle',
      },
      {
        type: 'game', title: 'Class noise battle', minutes: 5, energy: 5, crowdRole: 'play',
        crowdAction: 'Your whole class yells on the MC’s cue',
        howToPlay: ['The MC points to one class at a time', 'Each class gets ten seconds of noise', 'A phone noise meter shows the peak on the screen'],
        winCondition: 'Highest meter reading after two rounds', players: 'Every class, the whole gym',
        supplies: [{ item: 'Phone with a noise meter app', qty: 1, bringerUid: '' }], songNone: true,
        transitionOut: 'The winner is announced over the first beat of the sendoff chant',
      },
      {
        type: 'hype', title: 'Let’s go Blazers sendoff', minutes: 3, energy: 5, crowdRole: 'cheer',
        crowdAction: 'The whole gym chants Let’s go Blazers, then claps the teams out',
        performers: 'Pit Crew leads from the floor', mediaNone: true,
        startCue: 'MC raises both arms and Pit Crew starts the chant',
        transitionOut: 'Classes leave by section while the chant keeps going',
      },
    ],
  },
  {
    // Talk is the most expensive thing on the program: a drained open, two passive blocks, a logistics close.
    id: 'example-talk',
    title: 'Bad example: The announcement sandwich',
    template: 'Bad example: The announcement sandwich',
    theme: 'Blue out',
    goals: GOALS,
    segments: [
      {
        type: 'info', title: 'Welcome and bleacher rules', minutes: 2, energy: 1, crowdRole: 'watch',
        crowdAction: 'Sit and listen', speaker: 'MC reading from a paper',
        keyMessage: 'Welcome, here are the rules for the bleachers, where to sit and how we leave at the end.',
        transitionOut: 'MC reads the next announcement',
      },
      {
        type: 'info', title: 'Club announcements', minutes: 2, energy: 1, crowdRole: 'watch',
        crowdAction: 'Sit and listen', speaker: 'Three club presidents, one at a time',
        keyMessage: 'Club meeting times, fundraiser dates and sign-up deadlines.',
        transitionOut: 'Wait while the next speaker walks down from the bleachers',
      },
      {
        type: 'recognition', title: 'Every fall athlete by name', minutes: 6, energy: 2, crowdRole: 'watch',
        crowdAction: 'Listen while every name is read', honorees: 'All fall athletes', walkupNone: true,
        transitionOut: 'Athletes walk back to their seats',
      },
      { ...relay, minutes: 5, transitionOut: 'MC pulls out the reminders' },
      {
        type: 'info', title: 'Reminders for next week', minutes: 2, energy: 2, crowdRole: 'watch',
        crowdAction: 'Sit and listen', speaker: 'Assistant principal',
        keyMessage: 'Testing schedule, parking changes and the new lunch lines.',
        transitionOut: 'Classes leave by section',
      },
    ],
  },
  {
    // The numbers look fine and the app raises no warning, but 15 people play while everyone else waits.
    id: 'example-spectator',
    title: 'Bad example: The spectator show',
    template: 'Bad example: The spectator show',
    theme: 'Blue out',
    goals: GOALS,
    segments: [
      {
        type: 'hype', title: 'Walk-in', minutes: 3, energy: 4, crowdRole: 'watch',
        crowdAction: 'Wait for the gym to quiet down', performers: 'MC', mediaNone: true,
        startCue: 'MC waits until everyone stops talking', transitionOut: 'MC explains musical chairs',
      },
      {
        type: 'game', title: 'Musical chairs', minutes: 8, energy: 4, crowdRole: 'watch', crowdAction: 'Watch',
        howToPlay: ['The MC picks six students from the bleachers', 'The MC explains every rule on the mic', 'Play until one student is left'],
        winCondition: 'Last student in a chair', players: '6 students the MC picks',
        supplies: [{ item: 'Chairs', qty: 5, bringerUid: '' }], songNone: true,
        transitionOut: 'Wait while the chairs are carried off and someone finds the trivia mic',
      },
      {
        type: 'game', title: 'Trivia', minutes: 6, energy: 3, crowdRole: 'watch', crowdAction: 'Wait while the players think',
        howToPlay: ['Two players come down', 'The MC reads ten questions', 'Players write answers on whiteboards'],
        winCondition: 'Most right answers', players: '2 players',
        supplies: [{ item: 'Whiteboards', qty: 2, bringerUid: '' }, { item: 'Markers', qty: 2, bringerUid: '' }], songNone: true,
        transitionOut: 'Pause while the pie table is set up',
      },
      {
        type: 'game', title: 'Pie a teacher', minutes: 5, energy: 4, crowdRole: 'watch', crowdAction: 'Watch the teacher get pied',
        howToPlay: ['The MC calls one student down', 'The student pies a teacher', 'Clean up the floor'],
        winCondition: 'The teacher gets pied', players: '1 student and 1 teacher',
        supplies: [{ item: 'Whipped cream pies', qty: 2, bringerUid: '' }, { item: 'Towels', qty: 4, bringerUid: '' }], songNone: true,
        transitionOut: 'Everyone waits while the floor is mopped',
      },
      {
        type: 'hype', title: 'Video recap', minutes: 3, energy: 4, crowdRole: 'watch',
        crowdAction: 'Watch the screen', performers: 'A video on the projector', mediaNone: true,
        startCue: 'Someone finds the laptop and starts the video', transitionOut: 'Classes leave',
      },
    ],
  },
  {
    // Everything at maximum: no contrast so nothing feels like a peak, over time, and it ends on logistics.
    id: 'example-wall',
    title: 'Bad example: The wall of noise',
    template: 'Bad example: The wall of noise',
    theme: 'Blue out',
    goals: GOALS,
    segments: [
      {
        type: 'hype', title: 'Max volume opener', minutes: 5, energy: 5, crowdRole: 'cheer',
        crowdAction: 'Scream as loud as you can', performers: 'MC with the speaker turned all the way up', mediaNone: true,
        startCue: 'Strobe lights and the loudest song we have', transitionOut: 'Straight into the next game at full volume',
      },
      {
        type: 'game', title: 'Dodgeball blitz', minutes: 6, energy: 5, crowdRole: 'play', crowdAction: 'Yell',
        howToPlay: ['Ten players per class', 'Everyone throws at once', 'Last player standing wins'],
        winCondition: 'Last player standing', players: '10 per class',
        supplies: [{ item: 'Dodgeballs', qty: 12, bringerUid: '' }], songNone: true,
        transitionOut: 'MC yells the next thing over the music',
      },
      {
        type: 'hype', title: 'Hype video at full blast', minutes: 4, energy: 5, crowdRole: 'cheer',
        crowdAction: 'Scream at the screen', performers: 'A video on the projector', mediaNone: true,
        startCue: 'Video starts while the dodgeballs are still rolling', transitionOut: 'Tug of war rope comes out',
      },
      {
        type: 'game', title: 'Tug of war', minutes: 6, energy: 5, crowdRole: 'play', crowdAction: 'Yell for your class',
        howToPlay: ['Eight per class grab the rope', 'Pull on the whistle', 'Best of three'],
        winCondition: 'First class to win two pulls', players: '8 per class',
        supplies: [{ item: 'Tug of war rope', qty: 1, bringerUid: '' }], songNone: true,
        transitionOut: 'Chairs come out for musical chairs',
      },
      {
        type: 'game', title: 'Musical chairs at max volume', minutes: 6, energy: 5, crowdRole: 'cheer', crowdAction: 'Yell over the music',
        howToPlay: ['Ten players circle the chairs', 'The music stops without warning', 'Lose your chair and you’re out'],
        winCondition: 'Last player in a chair', players: '10 players',
        supplies: [{ item: 'Chairs', qty: 9, bringerUid: '' }], songNone: true,
        transitionOut: 'MC tries to quiet the gym for dismissal',
      },
      {
        type: 'info', title: 'How we leave the gym', minutes: 2, energy: 2, crowdRole: 'watch',
        crowdAction: 'Wait for your class to be called', speaker: 'MC',
        keyMessage: 'Wait for your class to be called before you leave.', transitionOut: 'Classes leave by section',
      },
    ],
  },
]

if (process.argv.includes('--remove')) {
  for (const ex of EXAMPLES) {
    const ref = db.doc(`events/${ex.id}`)
    for (const sub of ['segments', 'milestones', 'tasks', 'coordination', 'coachNotes']) {
      for (const d of (await ref.collection(sub).get()).docs) await d.ref.delete()
    }
    await ref.delete()
    await db.doc(`templates/${ex.id}`).delete()
  }
  console.log('Removed the example rallies and their templates.')
  process.exit(0)
}

const sponsor = (await db.collection('users').where('role', '==', 'sponsor').limit(1).get()).docs[0]
if (!sponsor) throw new Error('No sponsor found. Sign in as a sponsor first.')
const me = sponsor.id
const infoCap = ((await db.doc('settings/app').get()).get('infoCapMin') as number | undefined) ?? 2

for (const ex of EXAMPLES) {
  const ref = db.doc(`events/${ex.id}`)
  await ref.set({
    type: 'pepRally', title: ex.title, date: DATE, startTime: '10:20', theme: ex.theme, goals: ex.goals,
    status: 'Planning', demo: true, createdBy: me, createdAt: FieldValue.serverTimestamp(),
  })
  for (const d of (await ref.collection('segments').get()).docs) await d.ref.delete()
  const segs: Segment[] = ex.segments.map((s, i) => {
    const seg = { ...s, order: i + 1, ownerUid: me, status: 'notReady' } as Segment
    if (seg.type === 'game') seg.setupResetOwnerUid = me
    if (seg.type === 'recognition') seg.presenterUid = me
    seg.supplies = seg.supplies?.map((x) => ({ ...x, bringerUid: me }))
    if (!seg.supplies) delete seg.supplies
    const missing = missingFields(seg, infoCap)
    seg.missingFields = missing
    if (missing.length === 0) seg.status = 'ready'
    return seg
  })
  for (const seg of segs) {
    await ref.collection('segments').add({
      ...seg,
      ...(seg.status === 'ready' ? { readyBy: me, readyAt: FieldValue.serverTimestamp() } : {}),
      createdBy: me, createdAt: FieldValue.serverTimestamp(),
    })
  }
  await db.doc(`templates/${ex.id}`).set({ name: ex.template, type: 'pepRally', segments: snapshotSegments(segs), createdBy: me, createdAt: FieldValue.serverTimestamp() })
  const minutes = segs.reduce((n, s) => n + (s.minutes ?? 0), 0)
  console.log(`${ex.title}: ${segs.length} segments, ${minutes} minutes, ${segs.filter((s) => s.status === 'ready').length} Ready. #/events/${ex.id}`)
}
