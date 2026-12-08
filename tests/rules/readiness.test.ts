import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, collectionGroup, query, where, serverTimestamp, setDoc, updateDoc, deleteField, Timestamp } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Phase 3: the readiness gate and everything under an event. Emulator only.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment

const claims: Record<string, Record<string, unknown>> = {
  sponsor: { role: 'sponsor' },
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  member: { role: 'member' },
  viewer: {},
}
function as(who: keyof typeof claims) {
  return env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()
}

// ---------- Complete segments, one per type ----------

const universal = {
  title: 'Bean bag toss',
  ownerUid: 'officer',
  minutes: 4,
  energy: 4,
  crowdRole: 'cheer',
  crowdAction: 'Each side cheers for its grade',
  transitionOut: 'MC calls up the dance team',
  order: 1,
}

const complete = {
  game: {
    ...universal,
    type: 'game',
    howToPlay: ['Two players per grade', 'Toss from the line', 'Most in the hole wins'],
    winCondition: 'Most bags in after 60 seconds',
    players: 'Two per grade, picked by class officers',
    supplies: [{ item: 'Bean bags', qty: 8, bringerUid: 'member' }],
    songLink: 'https://example.com/song',
    setupResetOwnerUid: 'member',
  },
  hype: {
    ...universal,
    type: 'hype',
    performers: 'Dance team',
    mediaLink: 'https://example.com/mix',
    startCue: 'Lights drop',
  },
  recognition: {
    ...universal,
    type: 'recognition',
    honorees: 'Fall athletes of the month',
    nameListLink: 'https://docs.google.com/document/d/abc',
    presenterUid: 'sponsor',
    walkupLink: 'https://example.com/walkup',
  },
  info: {
    ...universal,
    type: 'info',
    minutes: 2,
    speaker: 'Principal',
    keyMessage: 'Buy tickets by Friday',
  },
} as const

// Each required field, and the value that leaves it empty.
const required: Record<keyof typeof complete, [string, unknown][]> = {
  game: [
    ['howToPlay', []],
    ['winCondition', ''],
    ['players', '   '],
    ['supplies', []],
    ['songLink', ''],
    ['setupResetOwnerUid', ''],
  ],
  hype: [
    ['performers', ''],
    ['mediaLink', ''],
    ['startCue', ''],
  ],
  recognition: [
    ['honorees', ''],
    ['nameListLink', ''],
    ['presenterUid', ''],
    ['walkupLink', ''],
  ],
  info: [
    ['speaker', ''],
    ['keyMessage', ''],
  ],
}
const universalEmpty: [string, unknown][] = [
  ['title', ''],
  ['ownerUid', ''],
  ['minutes', 0],
  ['energy', 0],
  ['crowdRole', 'dance'],
  ['crowdAction', ''],
  ['transitionOut', ' '],
]

const seg = (path: string) => (db: ReturnType<typeof as>) => doc(db, `events/e1/segments/${path}`)

function ready(data: Record<string, unknown>, by = 'officer') {
  return { ...data, status: 'ready', readyBy: by, readyAt: serverTimestamp() }
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(async () => {
  await env?.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'settings/app'), { schoolDomain: DOMAIN, infoCapMin: 2 })
    await setDoc(doc(db, 'users/member'), { team: 'Promo', role: 'member', onRoster: true, active: true })
    await setDoc(doc(db, 'events/e1'), {
      type: 'pepRally',
      title: 'Homecoming',
      date: '2027-01-15',
      goals: ['Loudest rally of the year'],
      status: 'Planning',
    })
    await setDoc(doc(db, 'events/locked'), { type: 'pepRally', title: 'Old', date: '2026-10-01', goals: [], status: 'Locked' })
    await setDoc(doc(db, 'events/e1/segments/existing'), { ...complete.game, status: 'notReady' })
    await setDoc(doc(db, 'events/e1/segments/readyOne'), { ...complete.game, status: 'ready', readyBy: 'officer' })
    await setDoc(doc(db, 'events/e1/tasks/mine'), { title: 'Buy bags', size: 'S', done: false, ownerUid: 'member' })
    await setDoc(doc(db, 'events/e1/tasks/team'), { title: 'Posters', size: 'M', done: false, ownerTeam: 'Promo' })
    await setDoc(doc(db, 'events/e1/tasks/other'), { title: 'Mic check', size: 'S', done: false, ownerUid: 'officer' })
    await setDoc(doc(db, 'events/e1/milestones/kickoff'), { key: 'kickoff', dueDate: '2026-12-25', status: 'upcoming' })
  })
})

// ---------- The gate ----------

describe('a complete segment of each type can be marked Ready', () => {
  for (const [type, data] of Object.entries(complete)) {
    it(type, async () => {
      await assertSucceeds(setDoc(seg(`new-${type}`)(as('officer')), ready(data)))
    })
  }
})

describe('every missing required field blocks Ready', () => {
  for (const [type, data] of Object.entries(complete) as [keyof typeof complete, Record<string, unknown>][]) {
    for (const [field, empty] of [...universalEmpty, ...required[type]]) {
      it(`${type}: empty ${field} fails, and the same write as Not ready passes`, async () => {
        const db = as('officer')
        await assertFails(setDoc(seg(`t-${type}-${field}`)(db), ready({ ...data, [field]: empty })))
        await assertSucceeds(setDoc(seg(`t-${type}-${field}`)(db), { ...data, [field]: empty, status: 'notReady' }))
      })
      it(`${type}: a missing ${field} fails`, async () => {
        const copy = { ...data }
        delete copy[field]
        await assertFails(setDoc(seg(`m-${type}-${field}`)(as('officer')), ready(copy)))
      })
    }
  }
})

describe('the "none" options count as filled', () => {
  it('game with no supplies and no music', async () => {
    const { supplies: _s, songLink: _l, ...rest } = complete.game
    await assertSucceeds(setDoc(seg('none-game')(as('officer')), ready({ ...rest, suppliesNone: true, songNone: true })))
  })
  it('hype with no media', async () => {
    const { mediaLink: _m, ...rest } = complete.hype
    await assertSucceeds(setDoc(seg('none-hype')(as('officer')), ready({ ...rest, mediaNone: true })))
  })
  it('recognition with no walk-up music', async () => {
    const { walkupLink: _w, ...rest } = complete.recognition
    await assertSucceeds(setDoc(seg('none-rec')(as('officer')), ready({ ...rest, walkupNone: true })))
  })
  it('a none flag set to false does not count', async () => {
    const { mediaLink: _m, ...rest } = complete.hype
    await assertFails(setDoc(seg('none-false')(as('officer')), ready({ ...rest, mediaNone: false })))
  })
})

describe('format rules inside the gate', () => {
  it('how to play allows at most 3 steps', async () => {
    await assertFails(setDoc(seg('four')(as('officer')), ready({ ...complete.game, howToPlay: ['a', 'b', 'c', 'd'] })))
  })
  it('each supply needs an item and who brings it, 6 at most', async () => {
    const db = as('officer')
    const bag = { item: 'Bags', qty: 1, bringerUid: 'member' }
    await assertFails(setDoc(seg('sup1')(db), ready({ ...complete.game, supplies: [bag, { ...bag, bringerUid: '' }] })))
    await assertFails(setDoc(seg('sup2')(db), ready({ ...complete.game, supplies: [{ ...bag, item: ' ' }] })))
    await assertFails(setDoc(seg('sup3')(db), ready({ ...complete.game, supplies: Array(7).fill(bag) })))
    await assertSucceeds(setDoc(seg('sup4')(db), ready({ ...complete.game, supplies: Array(6).fill(bag) })))
    await assertFails(setDoc(seg('sup5')(db), ready({ ...complete.game, supplies: [...Array(5).fill(bag), { item: 'Cones', qty: 4 }] })))
  })
  it('a blank step does not count', async () => {
    await assertFails(setDoc(seg('blank')(as('officer')), ready({ ...complete.game, howToPlay: ['a', ' '] })))
  })
  it('energy must be a whole number from 1 to 5', async () => {
    await assertFails(setDoc(seg('e6')(as('officer')), ready({ ...complete.hype, energy: 6 })))
    await assertFails(setDoc(seg('e35')(as('officer')), ready({ ...complete.hype, energy: 3.5 })))
  })
  it('the name list must be a Google Drive or Docs link', async () => {
    await assertFails(
      setDoc(seg('dropbox')(as('officer')), ready({ ...complete.recognition, nameListLink: 'https://dropbox.com/x' })),
    )
    await assertFails(
      setDoc(
        seg('fake')(as('officer')),
        ready({ ...complete.recognition, nameListLink: 'https://docs.google.com.evil.test/x' }),
      ),
    )
    await assertSucceeds(
      setDoc(seg('drive')(as('officer')), ready({ ...complete.recognition, nameListLink: 'https://drive.google.com/file/d/1' })),
    )
  })
  it('an info segment over the cap is never Ready, even with a sponsor override', async () => {
    await assertFails(setDoc(seg('long-info')(as('officer')), ready({ ...complete.info, minutes: 3 })))
    await assertFails(
      setDoc(
        seg('long-info2')(as('sponsor')),
        ready({ ...complete.info, minutes: 3, overrideReason: 'The principal insisted' }, 'sponsor'),
      ),
    )
  })
})

describe('emptying a field on a Ready segment', () => {
  it('fails if status stays Ready', async () => {
    await assertFails(updateDoc(seg('readyOne')(as('officer')), { winCondition: '' }))
    await assertFails(updateDoc(seg('readyOne')(as('officer')), { supplies: [] }))
    await assertFails(updateDoc(seg('readyOne')(as('officer')), { howToPlay: deleteField() }))
  })
  it('passes when the same write sets Not ready', async () => {
    await assertSucceeds(updateDoc(seg('readyOne')(as('officer')), { winCondition: '', status: 'notReady' }))
  })
  it('a sponsor can edit a Ready segment that has the full 6 supplies', async () => {
    const bag = { item: 'Bags', qty: 1, bringerUid: 'member' }
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'events/e1/segments/full'), { ...complete.game, supplies: Array(6).fill(bag), status: 'ready', readyBy: 'officer' }),
    )
    await assertSucceeds(updateDoc(seg('full')(as('sponsor')), { title: 'Bigger toss', overrideReason: '' }))
  })
  it('editing a Ready segment and keeping it complete is fine', async () => {
    await assertSucceeds(updateDoc(seg('readyOne')(as('officer')), { winCondition: 'Most bags in after 90 seconds' }))
  })
})

describe('sponsor override', () => {
  const gappy = { ...complete.hype, startCue: '' }
  it('a sponsor can mark Ready with gaps when they write a reason', async () => {
    await assertSucceeds(setDoc(seg('ov1')(as('sponsor')), ready({ ...gappy, overrideReason: 'Cue set at rehearsal' }, 'sponsor')))
  })
  it('a sponsor cannot override without a reason', async () => {
    await assertFails(setDoc(seg('ov2')(as('sponsor')), ready(gappy, 'sponsor')))
    await assertFails(setDoc(seg('ov3')(as('sponsor')), ready({ ...gappy, overrideReason: '  ' }, 'sponsor')))
  })
  it('an officer cannot override, even with a reason', async () => {
    await assertFails(setDoc(seg('ov4')(as('officer')), ready({ ...gappy, overrideReason: 'Trust me' })))
  })
  it('an officer can move an overridden segment, but not edit it while Ready', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'events/e1/segments/ovr'), { ...gappy, status: 'ready', overrideReason: 'Cue at rehearsal', readyBy: 'sponsor' }),
    )
    await assertSucceeds(updateDoc(seg('ovr')(as('officer')), { order: 5 }))
    await assertFails(updateDoc(seg('ovr')(as('officer')), { order: 6, title: 'Renamed' }))
    await assertFails(updateDoc(seg('ovr')(as('member')), { order: 7 }))
  })
  it('an officer cannot write an override reason at all', async () => {
    await assertFails(updateDoc(seg('existing')(as('officer')), { overrideReason: 'Sneaky' }))
  })
})

describe('who can write segments', () => {
  it('members and viewers cannot create or edit segments', async () => {
    for (const who of ['member', 'viewer'] as const) {
      await assertFails(setDoc(seg(`x-${who}`)(as(who)), { ...complete.game, status: 'notReady' }))
      await assertFails(updateDoc(seg('existing')(as(who)), { title: 'Mine now' }))
    }
  })
  it('club members read segments, viewers do not', async () => {
    await assertSucceeds(getDoc(seg('existing')(as('member'))))
    await assertFails(getDoc(seg('existing')(as('viewer'))))
  })
  it('viewers see only the sports schedule: no events, tasks, partners or milestones', async () => {
    await assertFails(getDoc(doc(as('viewer'), 'events/e1')))
    await assertFails(getDocs(collection(as('viewer'), 'events')))
    await assertFails(getDocs(collection(as('viewer'), 'events/e1/tasks')))
    await assertFails(getDocs(collection(as('viewer'), 'events/e1/coordination')))
    await assertFails(getDocs(collection(as('viewer'), 'events/e1/milestones')))
    await assertFails(getDocs(collectionGroup(as('viewer'), 'tasks')))
    await assertFails(getDocs(collectionGroup(as('viewer'), 'segments')))
    await assertSucceeds(getDoc(doc(as('member'), 'events/e1')))
  })
  it('the app never writes missingFields', async () => {
    await assertFails(updateDoc(seg('existing')(as('officer')), { missingFields: [] }))
    await assertFails(setDoc(seg('mf')(as('officer')), { ...complete.game, status: 'notReady', missingFields: [] }))
  })
  it('Ready is stamped with who marked it', async () => {
    await assertFails(setDoc(seg('stamp')(as('officer')), { ...complete.game, status: 'ready', readyBy: 'sponsor', readyAt: serverTimestamp() }))
  })
  it('segments of a locked event cannot change', async () => {
    await assertFails(setDoc(doc(as('officer'), 'events/locked/segments/s'), { ...complete.game, status: 'notReady' }))
  })
  it('the status locked cannot be written yet', async () => {
    await assertFails(updateDoc(seg('existing')(as('sponsor')), { status: 'locked' }))
  })
  it('officers can delete segments', async () => {
    await assertSucceeds(deleteDoc(seg('existing')(as('officer'))))
  })
})

// ---------- Events ----------

describe('events', () => {
  const newEvent = { type: 'homeGame', title: 'Senior night', date: '2027-02-01', goals: ['Pack the gym'], status: 'Planning' }
  it('officers create events in Planning', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'events/e2'), newEvent))
    await assertFails(setDoc(doc(as('officer'), 'events/e3'), { ...newEvent, status: 'Ready' }))
  })
  it('members and viewers cannot create events', async () => {
    await assertFails(setDoc(doc(as('member'), 'events/e2'), newEvent))
    await assertFails(setDoc(doc(as('viewer'), 'events/e2'), newEvent))
  })
  it('an event has at most 3 goals and a real date', async () => {
    await assertFails(setDoc(doc(as('officer'), 'events/e2'), { ...newEvent, goals: ['a', 'b', 'c', 'd'] }))
    await assertFails(setDoc(doc(as('officer'), 'events/e2'), { ...newEvent, date: 'Feb 1' }))
  })
  it('the app never writes the summary', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'events/e1'), { summary: { segmentsTotal: 1, segmentsReady: 1, overClock: false } }))
  })
  it('an event cannot be Ready until the summary says every segment is Ready and the clock fits', async () => {
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Ready' }))
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'events/e1'), { summary: { segmentsTotal: 3, segmentsReady: 2, overClock: false } }),
    )
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Ready' }))
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'events/e1'), { summary: { segmentsTotal: 3, segmentsReady: 3, overClock: true } }),
    )
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Ready' }))
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'events/e1'), { summary: { segmentsTotal: 3, segmentsReady: 3, overClock: false } }),
    )
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Ready' }))
  })
  it('an event with no goals cannot be Ready', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'events/e1'), { summary: { segmentsTotal: 1, segmentsReady: 1, overClock: false } }),
    )
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Ready', goals: [] }))
  })
  it('only a sponsor signs off, and only on a Ready event', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'events/e1'), {
        status: 'Ready',
        summary: { segmentsTotal: 1, segmentsReady: 1, overClock: false },
      }),
    )
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { signedOffBy: 'officer', signedOffAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('sponsor'), 'events/e1'), { signedOffBy: 'officer', signedOffAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'events/e1'), { signedOffBy: 'sponsor', signedOffAt: serverTimestamp() }))
  })
  it('the event type cannot change after it is created', async () => {
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { type: 'homeGame' }))
  })
  it('only a sponsor deletes an event', async () => {
    await assertFails(deleteDoc(doc(as('officer'), 'events/e1')))
    await assertSucceeds(deleteDoc(doc(as('sponsor'), 'events/e1')))
  })
  it('a locked event cannot be edited from the app', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'events/locked'), { title: 'New' }))
  })
})

// ---------- Tasks ----------

describe('tasks', () => {
  const t = (id: string, who: keyof typeof claims) => doc(as(who), `events/e1/tasks/${id}`)
  it('a member ticks off their own task', async () => {
    await assertSucceeds(updateDoc(t('mine', 'member'), { done: true, doneBy: 'member', doneAt: serverTimestamp() }))
  })
  it('a member ticks off their team’s task', async () => {
    await assertSucceeds(updateDoc(t('team', 'member'), { done: true, doneBy: 'member', doneAt: serverTimestamp() }))
  })
  it('a member cannot tick off someone else’s task', async () => {
    await assertFails(updateDoc(t('other', 'member'), { done: true, doneBy: 'member', doneAt: serverTimestamp() }))
  })
  it('a member cannot claim someone else did it, or edit anything else', async () => {
    await assertFails(updateDoc(t('mine', 'member'), { done: true, doneBy: 'officer', doneAt: serverTimestamp() }))
    await assertFails(updateDoc(t('mine', 'member'), { title: 'Easier task' }))
  })
  it('a member can undo their tick', async () => {
    await assertSucceeds(updateDoc(t('mine', 'member'), { done: true, doneBy: 'member', doneAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(t('mine', 'member'), { done: false, doneBy: null, doneAt: null }))
  })
  it('viewers cannot tick tasks', async () => {
    await assertFails(updateDoc(t('mine', 'viewer'), { done: true, doneBy: 'viewer', doneAt: serverTimestamp() }))
  })
  it('officers create tasks with a size and an owner', async () => {
    await assertSucceeds(setDoc(t('new', 'officer'), { title: 'Order shirts', size: 'L', done: false, ownerTeam: 'Production' }))
    await assertFails(setDoc(t('new2', 'officer'), { title: 'Order shirts', size: 'XL', done: false, ownerTeam: 'Production' }))
    await assertFails(setDoc(t('new3', 'officer'), { title: 'Order shirts', size: 'S', done: false }))
    await assertFails(setDoc(t('new4', 'member'), { title: 'Order shirts', size: 'S', done: false, ownerUid: 'member' }))
  })
  it('My stuff can find your tasks across events', async () => {
    await assertSucceeds(getDocs(query(collectionGroup(as('member'), 'tasks'), where('ownerUid', '==', 'member'))))
  })
})

// ---------- Coordination, milestones, templates, games, people ----------

describe('everything else under an event', () => {
  it('officers manage coordination items', async () => {
    const item = { partner: 'Band', partnerType: 'club', need: 'Drumline for the open', status: 'notAsked' }
    await assertSucceeds(setDoc(doc(as('officer'), 'events/e1/coordination/c1'), item))
    await assertFails(setDoc(doc(as('officer'), 'events/e1/coordination/c2'), { ...item, partnerType: 'parents' }))
    await assertFails(setDoc(doc(as('member'), 'events/e1/coordination/c3'), item))
  })
  it('officers mark a milestone done, but never move its date', async () => {
    const m = doc(as('officer'), 'events/e1/milestones/kickoff')
    await assertSucceeds(updateDoc(m, { status: 'done', doneAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(m, { status: 'upcoming', doneAt: null }))
    await assertFails(updateDoc(m, { dueDate: '2027-01-01' }))
    await assertFails(updateDoc(doc(as('member'), 'events/e1/milestones/kickoff'), { status: 'done', doneAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('sponsor'), 'events/e1/milestones/extra'), { status: 'upcoming' }))
  })
  it('templates: officers save them, members read them, viewers do not', async () => {
    const tpl = { name: 'Fall rally', type: 'pepRally', segments: [] }
    await assertSucceeds(setDoc(doc(as('officer'), 'templates/t1'), tpl))
    await assertSucceeds(getDoc(doc(as('member'), 'templates/t1')))
    await assertFails(getDoc(doc(as('viewer'), 'templates/t1')))
    await assertFails(setDoc(doc(as('member'), 'templates/t2'), tpl))
  })
  it('locking: officers lock a signed-off Ready event, only a sponsor unlocks, nothing changes while locked', async () => {
    const ready = { type: 'pepRally', title: 'Rally', date: '2027-01-15', goals: ['Loud'], status: 'Ready', summary: { segmentsTotal: 1, segmentsReady: 1, overClock: false } }
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'events/signed'), { ...ready, signedOffBy: 'sponsor', signedOffAt: Timestamp.fromMillis(1) })
      await setDoc(doc(c.firestore(), 'events/unsigned'), ready)
    })
    await assertFails(updateDoc(doc(as('officer'), 'events/unsigned'), { status: 'Locked' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1'), { status: 'Locked' })) // still Planning
    await assertFails(updateDoc(doc(as('member'), 'events/signed'), { status: 'Locked' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/signed'), { status: 'Locked', title: 'New name' }))
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/signed'), { status: 'Locked' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/signed'), { status: 'Ready' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/signed'), { status: 'Planning' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'events/signed'), { title: 'New name' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'events/signed'), { status: 'Planning' }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'events/signed'), { status: 'Ready' }))
  })
  it('rehearsals: editors log runs and actual times, members do not, and the gate is untouched', async () => {
    const run = { startedAt: Timestamp.fromMillis(1), endedAt: Timestamp.fromMillis(2), segmentTimes: [], createdBy: 'officer' }
    await assertSucceeds(setDoc(doc(as('officer'), 'events/e1/rehearsals/r1'), run))
    await assertSucceeds(getDoc(doc(as('member'), 'events/e1/rehearsals/r1')))
    await assertFails(getDoc(doc(as('viewer'), 'events/e1/rehearsals/r1')))
    await assertFails(setDoc(doc(as('member'), 'events/e1/rehearsals/r2'), { ...run, createdBy: 'member' }))
    await assertFails(setDoc(doc(as('officer'), 'events/e1/rehearsals/r3'), { ...run, createdBy: 'someone' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/rehearsals/r1'), { segmentTimes: [1] }))
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'events/e1/segments/rs'), { type: 'info', status: 'notReady', order: 1 }))
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/e1/segments/rs'), { rehearsalActualSec: 95 }))
    await assertFails(updateDoc(doc(as('member'), 'events/e1/segments/rs'), { rehearsalActualSec: 90 }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/segments/rs'), { rehearsalActualSec: 90, status: 'ready' }))
    // A sponsor-overridden Ready segment: the normal edit rule refuses officers here, so only
    // the narrow rehearsal rule decides. It takes a real time and refuses a bad one.
    await env.withSecurityRulesDisabled((c) =>
      setDoc(doc(c.firestore(), 'events/e1/segments/ro'), { type: 'info', status: 'ready', order: 2, overrideReason: 'Speaker confirmed by email' }),
    )
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/e1/segments/ro'), { rehearsalActualSec: 120 }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/segments/ro'), { rehearsalActualSec: -1 }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/segments/ro'), { rehearsalActualSec: 1.5 }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/segments/ro'), { rehearsalActualSec: 120, title: 'Changed' }))
  })
  it('the sports schedule: anyone at school reads it, nobody writes it from the app', async () => {
    await assertSucceeds(getDoc(doc(as('viewer'), 'sports/schedule')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'sports/schedule')))
    await assertFails(getDoc(doc(env.authenticatedContext('outsider', { email: 'outsider@gmail.com', email_verified: true, role: 'sponsor' }).firestore(), 'sports/schedule')))
    await assertFails(setDoc(doc(as('sponsor'), 'sports/schedule'), { games: [] }))
  })
  it('games and display names are read-only, and for the club only (the card index is open to Speed Dating players)', async () => {
    await assertSucceeds(getDoc(doc(as('member'), 'games/g1')))
    await assertSucceeds(getDoc(doc(as('member'), 'meta/gamesIndex')))
    await assertSucceeds(getDoc(doc(as('member'), 'people/member')))
    await assertFails(getDoc(doc(as('viewer'), 'games/g1')))
    await assertSucceeds(getDoc(doc(as('viewer'), 'meta/gamesIndex'))) // Speed Dating players read the cards
    await assertFails(getDoc(doc(as('viewer'), 'people/member')))
    await assertFails(setDoc(doc(as('sponsor'), 'games/g1'), { title: 'x' }))
    await assertFails(setDoc(doc(as('sponsor'), 'people/member'), { displayName: 'x' }))
  })
})

describe('members can edit plans, when a sponsor allows it', () => {
  const allow = (on: boolean) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'settings/app'), { membersCanEdit: on })
    })
  const task = { title: 'Make posters', size: 'S', ownerTeam: 'Promo', done: false }

  it('keeps members out by default', async () => {
    const m = as('member')
    await assertFails(updateDoc(doc(m, 'events/e1'), { title: 'Renamed' }))
    await assertFails(setDoc(doc(m, 'events/e1/tasks/t9'), task))
    await assertFails(setDoc(doc(m, 'events/e1/segments/s9'), { ...complete.hype, status: 'notReady' }))
  })

  it('lets members plan once it is on, but not sign off, override or delete events', async () => {
    await allow(true)
    const m = as('member')
    await assertSucceeds(updateDoc(doc(m, 'events/e1'), { title: 'Renamed' }))
    await assertSucceeds(setDoc(doc(m, 'events/e1/tasks/t9'), task))
    await assertSucceeds(setDoc(doc(m, 'events/e1/segments/s9'), { ...complete.hype, status: 'notReady' }))
    await assertSucceeds(setDoc(doc(m, 'events/e1/coordination/c9'), { partner: 'Band', partnerType: 'club', need: 'Fight song', status: 'notAsked' }))
    await assertFails(deleteDoc(doc(m, 'events/e1')))
    await assertFails(setDoc(doc(m, 'events/e1/segments/s8'), { ...complete.hype, performers: '', status: 'ready', overrideReason: 'Trust me' }))
    await assertFails(setDoc(doc(as('viewer'), 'events/e1/tasks/t8'), task))
  })

  it('is a yes or no that only sponsors set', async () => {
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'settings/app'), { membersCanEdit: true }))
    await assertFails(updateDoc(doc(as('sponsor'), 'settings/app'), { membersCanEdit: 'yes' }))
    await assertFails(updateDoc(doc(as('officer'), 'settings/app'), { membersCanEdit: false }))
  })
})
