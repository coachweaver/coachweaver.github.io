import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Runs only against the local emulator, with a demo project id that can't reach real data.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000
const LAST_YEAR = Date.now() - 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment

type Who = { uid: string; email?: string; role?: string; officerUntil?: number; verified?: boolean }

const people: Record<string, Who> = {
  sponsor: { uid: 'sponsor', role: 'sponsor' },
  officer: { uid: 'officer', role: 'officer', officerUntil: NEXT_YEAR },
  expiredOfficer: { uid: 'oldOfficer', role: 'officer', officerUntil: LAST_YEAR },
  member: { uid: 'member', role: 'member' },
  viewer: { uid: 'viewer' },
  outsider: { uid: 'outsider', email: 'outsider@gmail.com', role: 'sponsor' },
  lookalike: { uid: 'lookalike', email: `kid@evil${DOMAIN}`, role: 'sponsor' },
  subdomain: { uid: 'subdomain', email: `kid@mail.${DOMAIN}`, role: 'sponsor' },
  unverified: { uid: 'unverified', role: 'sponsor', verified: false },
}

function as(name: keyof typeof people) {
  const p = people[name]
  const claims: Record<string, unknown> = {
    email: p.email ?? `${p.uid}@${DOMAIN}`,
    email_verified: p.verified ?? true,
  }
  if (p.role) claims.role = p.role
  if (p.officerUntil) claims.officerUntil = p.officerUntil
  return env.authenticatedContext(p.uid, claims).firestore()
}

const anon = () => env.unauthenticatedContext().firestore()

const baseUser = (uid: string) => ({
  displayName: uid,
  email: `${uid}@${DOMAIN}`,
  role: 'viewer',
  team: null,
  onRoster: false,
  officerUntil: null,
  active: true,
})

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
    for (const p of Object.values(people)) await setDoc(doc(db, 'users', p.uid), baseUser(p.uid))
    await setDoc(doc(db, 'events/e1'), { title: 'Homecoming rally' })
  })
})

describe('sign-in: only verified accounts on the exact school domain get in', () => {
  it('a signed-out visitor reads nothing', async () => {
    await assertFails(getDoc(doc(anon(), 'settings/app')))
    await assertFails(getDoc(doc(anon(), 'users/member')))
  })

  for (const name of ['outsider', 'lookalike', 'subdomain', 'unverified'] as const) {
    it(`${name} is refused even with a sponsor claim`, async () => {
      await assertFails(getDoc(doc(as(name), 'settings/app')))
      await assertFails(getDoc(doc(as(name), `users/${people[name].uid}`)))
      await assertFails(updateDoc(doc(as(name), 'settings/app'), { infoCapMin: 3 }))
    })
  }

  it('the domain check ignores letter case', async () => {
    const db = env
      .authenticatedContext('caps', { email: `Kid@${DOMAIN.toUpperCase()}`, email_verified: true })
      .firestore()
    await assertSucceeds(getDoc(doc(db, 'settings/app')))
  })
})

describe('settings/app', () => {
  for (const name of ['sponsor', 'officer', 'member', 'viewer'] as const) {
    it(`${name} can read settings`, async () => {
      await assertSucceeds(getDoc(doc(as(name), 'settings/app')))
    })
  }

  it('sponsor can edit settings', async () => {
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'settings/app'), { infoCapMin: 3 }))
  })

  for (const name of ['officer', 'member', 'viewer', 'expiredOfficer'] as const) {
    it(`${name} cannot edit settings`, async () => {
      await assertFails(updateDoc(doc(as(name), 'settings/app'), { infoCapMin: 3 }))
    })
  }

  it('nobody can change the school domain from the app, not even a sponsor', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'settings/app'), { schoolDomain: 'gmail.com' }))
  })

  it('settings cannot be created or deleted from the app', async () => {
    await assertFails(deleteDoc(doc(as('sponsor'), 'settings/app')))
    await assertFails(setDoc(doc(as('sponsor'), 'settings/other'), { schoolDomain: DOMAIN }))
  })
})

describe('users (roster): reading', () => {
  for (const name of ['sponsor', 'officer', 'expiredOfficer', 'member'] as const) {
    it(`${name} can read the whole roster`, async () => {
      await assertSucceeds(getDoc(doc(as(name), 'users/viewer')))
      await assertSucceeds(getDocs(collection(as(name), 'users')))
    })
  }

  it('viewer can read only their own record', async () => {
    await assertSucceeds(getDoc(doc(as('viewer'), 'users/viewer')))
    await assertFails(getDoc(doc(as('viewer'), 'users/member')))
    await assertFails(getDocs(collection(as('viewer'), 'users')))
  })
})

describe('users (roster): writing', () => {
  it('sponsor can set team, roster and active', async () => {
    await assertSucceeds(
      updateDoc(doc(as('sponsor'), 'users/member'), { team: 'Promo', teams: ['Promo', 'Production'], onRoster: true, active: true, title: 'President' }),
    )
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'users/member'), { team: null, teams: [] }))
    // The first team has to be one of the teams.
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { team: 'Promo', teams: ['Production'] }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { title: 'x'.repeat(41) }))
  })

  it('officers set teams for club members, and nothing else', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users/member'), { onRoster: true })
    })
    await assertSucceeds(updateDoc(doc(as('officer'), 'users/member'), { teams: ['Game Masters', 'Promo'], team: 'Game Masters' }))
    await assertFails(updateDoc(doc(as('officer'), 'users/member'), { teams: ['Hype Squad'] }))
    await assertFails(updateDoc(doc(as('officer'), 'users/member'), { title: 'President' }))
    await assertFails(updateDoc(doc(as('member'), 'users/officer'), { teams: ['Promo'], team: 'Promo' }))
    // Not on the roster: officers can't touch them.
    await assertFails(updateDoc(doc(as('officer'), 'users/viewer'), { teams: ['Promo'], team: 'Promo' }))
  })

  it('members pick their own primary team once, then ask an officer or sponsor to switch', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'users/member'), { onRoster: true, role: 'member' })
    })
    // Not a real team, or a list that doesn't start with it.
    await assertFails(updateDoc(doc(as('member'), 'users/member'), { team: 'Hype Squad', teams: ['Hype Squad'] }))
    await assertFails(updateDoc(doc(as('member'), 'users/member'), { team: 'Promo', teams: ['Production', 'Promo'] }))
    await assertSucceeds(updateDoc(doc(as('member'), 'users/member'), { team: 'Promo', teams: ['Promo'] }))
    // Once it's picked, switching goes through a request.
    await assertFails(updateDoc(doc(as('member'), 'users/member'), { team: 'Production', teams: ['Production'] }))
    // Viewers aren't in the club, so they don't pick.
    await assertFails(updateDoc(doc(as('viewer'), 'users/viewer'), { team: 'Promo', teams: ['Promo'] }))

    const req = (to: string, from = 'Promo') => ({ to, from, name: 'member', createdAt: serverTimestamp() })
    await assertFails(setDoc(doc(as('member'), 'teamRequests/member'), req('Promo')))
    await assertFails(setDoc(doc(as('member'), 'teamRequests/member'), req('Production', 'Game Masters')))
    await assertFails(setDoc(doc(as('member'), 'teamRequests/officer'), req('Production')))
    await assertFails(setDoc(doc(as('member'), 'teamRequests/member'), { ...req('Production'), extra: 1 }))
    await assertSucceeds(setDoc(doc(as('member'), 'teamRequests/member'), req('Production')))
    await assertSucceeds(getDoc(doc(as('member'), 'teamRequests/member')))
    await assertSucceeds(getDoc(doc(as('officer'), 'teamRequests/member')))
    await assertSucceeds(getDocs(collection(as('sponsor'), 'teamRequests')))
    await assertFails(getDoc(doc(as('viewer'), 'teamRequests/member')))
    await assertFails(deleteDoc(doc(as('viewer'), 'teamRequests/member')))
    // Approving: an officer moves them, then clears the request.
    await assertSucceeds(updateDoc(doc(as('officer'), 'users/member'), { team: 'Production', teams: ['Production'] }))
    await assertSucceeds(deleteDoc(doc(as('officer'), 'teamRequests/member')))
    // A member can also cancel their own.
    await assertSucceeds(setDoc(doc(as('member'), 'teamRequests/member'), req('Promo', 'Production')))
    await assertSucceeds(deleteDoc(doc(as('member'), 'teamRequests/member')))
  })

  it('everyone sets their own grade, and only that', async () => {
    await assertSucceeds(updateDoc(doc(as('viewer'), 'users/viewer'), { grade: 11 }))
    await assertFails(updateDoc(doc(as('viewer'), 'users/viewer'), { grade: 13 }))
    await assertFails(updateDoc(doc(as('viewer'), 'users/member'), { grade: 10 }))
  })

  it('profile photos are your own, small JPEGs, read by the club', async () => {
    const jpeg = 'data:image/jpeg;base64,' + 'A'.repeat(200)
    await assertSucceeds(setDoc(doc(as('member'), `photos/${people.member.uid}`), { data: jpeg, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), 'photos/someoneelse'), { data: jpeg, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), `photos/${people.member.uid}`), { data: 'data:image/png;base64,AAAA', updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), `photos/${people.member.uid}`), { data: 'data:image/jpeg;base64,' + 'A'.repeat(60000), updatedAt: serverTimestamp() }))
    await assertSucceeds(getDoc(doc(as('officer'), `photos/${people.member.uid}`)))
    await assertFails(getDoc(doc(as('viewer'), `photos/${people.member.uid}`)))
  })

  it('photo originals are private to their owner: a JPEG up to 900,000 characters and the crop', async () => {
    const jpeg = 'data:image/jpeg;base64,' + 'A'.repeat(2000)
    const crop = { x: 10, y: 20, side: 300 }
    const mine = `photoOriginals/${people.member.uid}`
    await assertSucceeds(setDoc(doc(as('member'), mine), { data: jpeg, crop, updatedAt: serverTimestamp() }))
    await assertSucceeds(setDoc(doc(as('member'), mine), { data: 'data:image/jpeg;base64,' + 'A'.repeat(899000), crop, updatedAt: serverTimestamp() }))
    await assertSucceeds(getDoc(doc(as('member'), mine)))
    await assertFails(getDoc(doc(as('officer'), mine)))
    await assertFails(getDoc(doc(as('sponsor'), mine)))
    await assertFails(setDoc(doc(as('officer'), mine), { data: jpeg, crop, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), mine), { data: 'data:image/svg+xml;base64,AAAA', crop, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), mine), { data: 'data:image/jpeg;base64,' + 'A'.repeat(900001), crop, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), mine), { data: jpeg, crop: { x: 'a', y: 0, side: 1 }, updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), mine), { data: jpeg, crop, extra: true, updatedAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(doc(as('member'), mine)))
  })

  it('sponsor can set first and last name and the display name, but not the email', async () => {
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'users/member'), { firstName: 'Ada', lastName: 'Lee', displayName: 'Ada Lee' }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'users/member'), { shownAs: 'Coach Lee', displayName: 'Coach Lee' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { shownAs: 'x'.repeat(41) }))
    await assertFails(updateDoc(doc(as('member'), 'users/member'), { shownAs: 'Boss' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { displayName: '  ' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { firstName: 'x'.repeat(41) }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { email: 'someone@else.test' }))
    await assertFails(updateDoc(doc(as('officer'), 'users/member'), { displayName: 'Changed' }))
  })

  it('sponsor cannot set a team that does not exist', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { team: 'Hype Squad' }))
  })

  it('sponsor cannot write onRoster or active as anything but true or false', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { onRoster: 'yes' }))
  })

  it('role and officerUntil can only be set by the setRole function, not even by a sponsor', async () => {
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { role: 'officer' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'users/member'), { officerUntil: NEXT_YEAR }))
  })

  for (const name of ['officer', 'member', 'viewer'] as const) {
    it(`${name} cannot change roster records, including their own role`, async () => {
      await assertFails(updateDoc(doc(as(name), 'users/member'), { displayName: 'Changed' }))
      await assertFails(updateDoc(doc(as(name), `users/${people[name].uid}`), { role: 'sponsor' }))
    })
  }

  it('nobody creates or deletes user records from the app', async () => {
    await assertFails(setDoc(doc(as('sponsor'), 'users/newkid'), baseUser('newkid')))
    await assertFails(setDoc(doc(as('viewer'), 'users/viewer'), { ...baseUser('viewer'), role: 'sponsor' }))
    await assertFails(deleteDoc(doc(as('sponsor'), 'users/member')))
  })
})

describe('collections the app never uses stay closed', () => {
  for (const name of ['sponsor', 'officer', 'member', 'viewer'] as const) {
    it(`${name} cannot read or write an unknown collection`, async () => {
      await assertFails(getDoc(doc(as(name), 'secrets/x')))
      await assertFails(setDoc(doc(as(name), 'secrets/y'), { title: 'x' }))
    })
  }

  it('nobody writes mail from the app', async () => {
    await assertFails(setDoc(doc(as('sponsor'), 'mail/m1'), { to: 'a@b.c' }))
  })
})

describe('the demo flag is set only by scripts', () => {
  const rally = { type: 'pepRally', title: 'Rally', date: '2027-01-15', goals: ['Be loud'], status: 'Planning' }
  it('an officer creates an event, but not one marked demo', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'events/d1'), rally))
    await assertFails(setDoc(doc(as('officer'), 'events/d2'), { ...rally, demo: true }))
  })
  it('an officer edits a demo event but cannot turn the flag off', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'events/d3'), { ...rally, demo: true }))
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/d3'), { title: 'Demo rally' }))
    await assertFails(updateDoc(doc(as('officer'), 'events/d3'), { demo: false }))
  })
})
