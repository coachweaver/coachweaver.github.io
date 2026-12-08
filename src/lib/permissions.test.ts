import { describe, expect, it } from 'vitest'
import { can, effectiveRole, type Action, type Role } from './permissions'

// Each row is one line of the roles table in CLAUDE.md: sponsor, officer, member, viewer.
const expected: Record<Action, [boolean, boolean, boolean, boolean]> = {
  viewEvents: [true, true, true, false],
  editPlan: [true, true, false, false],
  markReady: [true, true, false, false],
  overrideGate: [true, false, false, false],
  signOff: [true, false, false, false],
  markOwnTaskDone: [true, true, true, false],
  submitDebrief: [false, false, true, false],
  seeDebriefResults: [true, true, true, false],
  useCoach: [true, true, false, false],
  manageClub: [true, false, false, false],
  leadCrew: [true, true, false, false],
}
const roles: Role[] = ['sponsor', 'officer', 'member', 'viewer']

describe('can', () => {
  for (const [action, row] of Object.entries(expected)) {
    it(`matches the roles table for ${action}`, () => {
      expect(roles.map((r) => can(r, action as Action))).toEqual(row)
    })
  }
})

describe('effectiveRole', () => {
  const now = 1_000_000
  it('keeps sponsors and members as they are', () => {
    expect(effectiveRole('sponsor', undefined, now)).toBe('sponsor')
    expect(effectiveRole('member', undefined, now)).toBe('member')
  })
  it('keeps an officer whose term has not ended', () => {
    expect(effectiveRole('officer', now + 1, now)).toBe('officer')
  })
  it('turns an officer into a member once the term ends', () => {
    expect(effectiveRole('officer', now, now)).toBe('member')
    expect(effectiveRole('officer', undefined, now)).toBe('member')
  })
  it('treats no claim or an unknown claim as a viewer', () => {
    expect(effectiveRole(undefined, undefined, now)).toBe('viewer')
    expect(effectiveRole('admin', undefined, now)).toBe('viewer')
  })
})
