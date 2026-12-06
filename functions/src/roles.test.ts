import { describe, expect, it } from 'vitest'
import { isSchoolEmail, officerUntilMs, planRoleChange } from './roles.js'

describe('officerUntilMs', () => {
  it('ends at midnight New York time after the last day (summer, UTC-4)', () => {
    expect(new Date(officerUntilMs('2027-06-04')).toISOString()).toBe('2027-06-05T04:00:00.000Z')
  })

  it('handles winter time (UTC-5)', () => {
    expect(new Date(officerUntilMs('2027-01-15')).toISOString()).toBe('2027-01-16T05:00:00.000Z')
  })

  it('handles the night the clocks change', () => {
    // Clocks fall back at 2 a.m. on Nov 7, 2027, so midnight that night is UTC-5.
    expect(new Date(officerUntilMs('2027-11-06')).toISOString()).toBe('2027-11-07T04:00:00.000Z')
    expect(new Date(officerUntilMs('2027-11-07')).toISOString()).toBe('2027-11-08T05:00:00.000Z')
  })

  it('rejects a badly written date', () => {
    expect(() => officerUntilMs('June 4')).toThrow()
  })
})

describe('isSchoolEmail', () => {
  it('accepts only the exact domain', () => {
    expect(isSchoolEmail('kid@school.test', 'school.test')).toBe(true)
    expect(isSchoolEmail('Kid@SCHOOL.test', 'school.test')).toBe(true)
    expect(isSchoolEmail('kid@evilschool.test', 'school.test')).toBe(false)
    expect(isSchoolEmail('kid@mail.school.test', 'school.test')).toBe(false)
    expect(isSchoolEmail('a@b@school.test', 'school.test')).toBe(false)
    expect(isSchoolEmail(null, 'school.test')).toBe(false)
  })
})

describe('planRoleChange', () => {
  const base = { callerUid: 'sponsor', targetUid: 'kid', schoolYearEnd: '2099-06-04' }

  it('rejects an unknown role', () => {
    expect(planRoleChange({ ...base, role: 'admin' }).ok).toBe(false)
  })

  it('stops a sponsor from changing their own role', () => {
    expect(planRoleChange({ ...base, targetUid: 'sponsor', role: 'viewer' }).ok).toBe(false)
  })

  it('removes the claim for a viewer', () => {
    expect(planRoleChange({ ...base, role: 'viewer' })).toEqual({ ok: true, claims: null, officerUntil: null })
  })

  it('gives an officer an end date', () => {
    const r = planRoleChange({ ...base, role: 'officer' })
    expect(r.ok && r.claims).toEqual({ role: 'officer', officerUntil: officerUntilMs('2099-06-04') })
  })

  it('needs a school year end date in the future for officers', () => {
    expect(planRoleChange({ ...base, role: 'officer', schoolYearEnd: undefined }).ok).toBe(false)
    expect(planRoleChange({ ...base, role: 'officer', schoolYearEnd: '2020-06-04' }).ok).toBe(false)
  })

  it('members and sponsors have no end date', () => {
    expect(planRoleChange({ ...base, role: 'member' })).toEqual({
      ok: true,
      claims: { role: 'member' },
      officerUntil: null,
    })
  })
})
