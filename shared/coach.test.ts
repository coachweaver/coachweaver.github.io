import { describe, expect, it } from 'vitest'
import { Labeler, buildSnapshot, checkReply, hintAllowed, planFingerprint, stageFor, suggestionValue, unlabel, type CoachPerson, type SnapshotInput } from './coach'
import type { Segment } from './types'

const people: CoachPerson[] = [
  { id: 'u1', displayName: 'Jordan Lee', role: 'officer', team: 'Production' },
  { id: 'u2', displayName: 'Avery Stone', role: 'member', team: 'Game Masters' },
  { id: 'u3', displayName: 'Sam Rivera', role: 'sponsor', team: null },
]
const NAMES = /\b(Jordan|Lee|Avery|Stone|Sam|Rivera|Patel|Mia|Chen)\b|@/i

const segments: (Segment & { id: string })[] = [
  {
    id: 's1', order: 1, type: 'game', title: 'Class relay', ownerUid: 'u1', minutes: 6, energy: 5, crowdRole: 'play',
    crowdAction: 'Cheer for your grade', transitionOut: 'Avery grabs the mic', howToPlay: ['Run to the cone', 'Pass the baton', 'First back wins'],
    winCondition: 'First grade back', players: '4 per grade', supplies: [{ item: 'Cones', qty: 8, bringerUid: 'u2' }], songLink: 'https://x.test/song',
    setupResetOwnerUid: 'u2', status: 'notReady',
  },
  { id: 's2', order: 2, type: 'recognition', title: 'Fall athletes', ownerUid: 'u2', minutes: 4, energy: 3, honorees: 'Mia Chen, Jordan Lee', nameListLink: 'https://docs.google.com/x', presenterUid: 'u3', status: 'notReady' },
  { id: 's3', order: 3, type: 'info', title: 'Welcome', minutes: 2, energy: 2, speaker: 'Jordan', keyMessage: 'Spirit week starts Monday', status: 'notReady' },
]

const input: SnapshotInput = {
  event: { type: 'pepRally', title: 'Winter rally', date: '2027-01-15', goals: ['Every grade cheers', 'Sam Rivera wants it loud'], status: 'Planning' },
  segments,
  tasks: [
    { title: 'Ask Jordan about the mic', ownerUid: 'u2', dueAt: '2027-01-01', size: 'S', done: false, segmentId: 's1' },
    { title: 'Posters', ownerTeam: 'Promo', size: 'M', done: false },
    { title: 'Done already', ownerUid: 'u1', size: 'S', done: true },
  ],
  partners: [{ partner: 'Mrs. Patel', partnerType: 'teacher', need: 'Use the gym', askBy: '2027-01-02', status: 'notAsked' }],
  milestones: [
    { key: 'kickoff', dueDate: '2026-12-25', status: 'done' },
    { key: 'drafts', dueDate: '2027-01-01', status: 'behind' },
    { key: 'ready', dueDate: '2027-01-08', status: 'upcoming' },
    { key: 'debriefClose', dueDate: '2027-01-17', status: 'upcoming' },
  ],
  people,
  principles: ['Every segment earns or spends energy.'],
  infoCapMin: 2,
  showMin: 27,
  energyRules: { openMin: 3, closeMin: 4, lowThreshold: 2 },
  today: '2027-01-05',
}

describe('the snapshot sent to the model', () => {
  const { snapshot, labels } = buildSnapshot(input, { hintAllowed: false, trigger: 'onDemand', question: 'Is Jordan ready to MC?' })
  const text = JSON.stringify(snapshot)

  it('contains no names, emails or links', () => {
    expect(text).not.toMatch(NAMES)
    expect(text).not.toContain('https://')
  })

  it('uses role labels for people and partners, and keeps the real names on our side', () => {
    expect(snapshot.segments[0].owner).toBe('Officer A')
    expect(text).toContain('Member A')
    expect(text).toContain('Sponsor A')
    expect(snapshot.coordination[0].partner).toBe('Teacher A')
    expect(snapshot.officerQuestion).toBe('Is Officer A ready to MC?')
    expect(labels).toMatchObject({ 'Officer A': 'Jordan Lee', 'Member A': 'Avery Stone', 'Teacher A': 'Mrs. Patel' })
  })

  it('withholds honorees and links, and says whether they are filled', () => {
    expect(snapshot.segments[1]).toMatchObject({ honorees: 'listed (names withheld)', nameList: 'linked' })
    expect(snapshot.segments[0]).toMatchObject({ song: 'linked' })
  })

  it('carries the plan facts the coach reasons from', () => {
    expect(snapshot.event.daysUntil).toBe(10)
    expect(snapshot.currentMilestone).toBe('drafts')
    expect(snapshot.tone).toBe('plain')
    expect(snapshot.clock).toMatchObject({ used: 12, available: 27, over: false })
    expect(snapshot.segments[2].missingFields).toEqual(expect.arrayContaining(['ownerUid', 'crowdRole']))
    expect(snapshot.openTasks).toHaveLength(2)
    expect(snapshot.openTasks[0]).toMatchObject({ overdue: true, segment: 1, owner: 'Member A' })
    expect(snapshot.openTasks[1].owner).toBe('Promo team')
    expect(snapshot.coordination[0].late).toBe(true)
  })
})

describe('labels', () => {
  it('gives each person one label and swaps them back in the browser', () => {
    const L = new Labeler(people)
    expect(L.person('u1')).toBe('Officer A')
    expect(L.person('u1')).toBe('Officer A')
    expect(L.person('u2')).toBe('Member A')
    expect(L.scrub('jordan and Avery Stone')).toBe('Officer A and Member A')
    expect(unlabel('Ask Officer A and Member A.', L.labels)).toBe('Ask Jordan Lee and Avery Stone.')
  })
})

describe('stage and tone', () => {
  it('starts curious, names gaps at drafts and gets firm from Ready on', () => {
    expect(stageFor(input.milestones, '2026-12-20').tone).toBe('curious')
    expect(stageFor(input.milestones, '2027-01-03').tone).toBe('plain')
    expect(stageFor(input.milestones, '2027-01-08').tone).toBe('firm')
  })
})

describe('hints', () => {
  const fp = planFingerprint(segments, 's1')
  it('unlocks on the second ask with nothing changed, and only once', () => {
    expect(hintAllowed([], fp)).toBe(false)
    expect(hintAllowed([{ fingerprint: fp }], fp)).toBe(true)
    expect(hintAllowed([{ fingerprint: fp, hint: 'Look at the order' }, { fingerprint: fp }], fp)).toBe(false)
  })
  it('sees any change to the segment, nested supplies included', () => {
    const changed = segments.map((s) => (s.id === 's1' ? { ...s, supplies: [{ item: 'Cones', qty: 9, bringerUid: 'u2' }] } : s))
    expect(planFingerprint(changed, 's1')).not.toBe(fp)
    expect(hintAllowed([{ fingerprint: fp }], planFingerprint(changed, 's1'))).toBe(false)
    const statusOnly = segments.map((s) => (s.id === 's1' ? { ...s, missingFields: ['x'] } : s))
    expect(planFingerprint(statusOnly, 's1')).toBe(fp)
  })
})

describe('the asker name', () => {
  it('sends only the word Asker, and maps it to the first name in the browser', () => {
    const { snapshot, labels } = buildSnapshot(input, { hintAllowed: false, trigger: 'onDemand', askerUid: input.people[0].id })
    expect(JSON.stringify(snapshot)).not.toMatch(NAMES)
    expect(snapshot).toMatchObject({ asker: 'Asker' })
    const first = input.people[0].displayName.split(' ')[0]
    expect(unlabel('Asker, that opener works.', labels)).toBe(`${first}, that opener works.`)
  })
  it('leaves the name out when no asker is picked', () => {
    const { snapshot, labels } = buildSnapshot(input, { hintAllowed: false, trigger: 'onDemand' })
    expect(snapshot).not.toHaveProperty('asker')
    expect(labels).not.toHaveProperty('Asker')
  })
})

describe('checking the reply', () => {
  it('keeps a short message, and allows no questions when there is a message', () => {
    const r = checkReply({ message: '  Solid opener. Now the handoff.  ', questions: [], hint: null, suggestions: [] }, segments, false)
    expect(r).toMatchObject({ message: 'Solid opener. Now the handoff.', questions: [] })
    expect(checkReply({ message: 'x'.repeat(900), questions: [], hint: null, suggestions: [] }, segments, false).message).toHaveLength(400)
    expect(checkReply({ questions: [], hint: null, suggestions: [] }, segments, false).questions).toHaveLength(1)
  })

  it('keeps 1 to 3 questions and drops a hint that is not unlocked', () => {
    const r = checkReply({ questions: ['a?', 'b?', 'c?', 'd?'], hint: 'try this', suggestions: [] }, segments, false)
    expect(r.questions).toEqual(['a?', 'b?', 'c?'])
    expect(r.hint).toBeNull()
    expect(checkReply({ questions: [], hint: 'try this', suggestions: [] }, segments, true)).toMatchObject({ hint: 'try this' })
  })
  it('keeps only reformatting of words already in the plan', () => {
    const r = checkReply(
      {
        questions: ['q?'],
        hint: null,
        suggestions: [
          { segmentId: 's3', field: 'keyMessage', after: 'Spirit week starts Monday.' }, // ok
          { segmentId: 's1', field: 'howToPlay', after: 'Run\nPass\nWin\nCelebrate' }, // 4 steps
          { segmentId: 's3', field: 'crowdAction', after: 'Clap' }, // empty before: new content
          { segmentId: 's1', field: 'songLink', after: 'https://x' }, // not allowed
          { segmentId: 'nope', field: 'title', after: 'x' },
        ],
      },
      segments,
      false,
    )
    expect(r.suggestions).toEqual([{ segmentId: 's3', field: 'keyMessage', before: 'Spirit week starts Monday', after: 'Spirit week starts Monday.', status: 'open' }])
  })
  it('keeps suggestions to the focus segment and never repeats one still open or rejected', () => {
    const reply = {
      questions: ['q?'],
      hint: null,
      suggestions: [
        { segmentId: 's3', field: 'keyMessage', after: 'Spirit week starts Monday.' },
        { segmentId: 's1', field: 'winCondition', after: 'The first grade back wins.' },
      ],
    }
    expect(checkReply(reply, segments, false, { focusSegmentId: 's1' }).suggestions.map((s) => s.segmentId)).toEqual(['s1'])
    const earlier = [{ segmentId: 's3', field: 'keyMessage' as const, before: 'Spirit week starts Monday', after: 'Spirit week starts Monday!', status: 'rejected' as const }]
    expect(checkReply(reply, segments, false, { earlier }).suggestions.map((s) => s.segmentId)).toEqual(['s1'])
    // Once the officers change the field, a new suggestion for it is fine again.
    expect(checkReply(reply, segments, false, { earlier: [{ ...earlier[0], before: 'an older message' }] }).suggestions).toHaveLength(2)
  })

  it('turns accepted steps back into a list', () => {
    expect(suggestionValue('howToPlay', 'Run\n\nPass \nWin')).toEqual(['Run', 'Pass', 'Win'])
    expect(suggestionValue('title', 'Relay')).toBe('Relay')
  })
})
