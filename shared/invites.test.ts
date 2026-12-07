import { describe, expect, it } from 'vitest'
import { parseInvites } from './invites.js'

describe('parseInvites', () => {
  it('reads names with emails and bare emails, in any capitals', () => {
    const r = parseInvites('Ada Lee <ada.lee@school.test>,\njo.park@school.test,\nMax.Ray@School.test', 'school.test')
    expect(r.invites).toEqual([
      { email: 'ada.lee@school.test', name: 'Ada Lee' },
      { email: 'jo.park@school.test', name: '' },
      { email: 'max.ray@school.test', name: '' },
    ])
    expect(r.rejected).toEqual([])
  })
  it('skips repeats and rejects emails outside the school', () => {
    const r = parseInvites('a@school.test; A@school.test; b@gmail.com; not an email', 'school.test')
    expect(r.invites.map((i) => i.email)).toEqual(['a@school.test'])
    expect(r.rejected).toEqual(['b@gmail.com', 'not an email'])
  })
})
