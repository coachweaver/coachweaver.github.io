import { describe, expect, it } from 'vitest'
import { clockAt, pepRallyRows } from './runRows'
import type { Segment } from '../../shared/types'

const seg = (id: string, minutes: number) => ({ id, type: 'info', status: 'ready', order: 1, minutes }) as Segment & { id: string }

describe('run sheet rows', () => {
  it('puts arrival first, dismissal last, and counts minutes', () => {
    const rows = pepRallyRows([seg('a', 3), seg('b', 5)], [{ name: 'Arrival', min: 2 }, { name: 'Dismissal', min: 1 }])
    expect(rows.map((r) => [r.kind === 'block' ? r.name : r.seg.id, r.startMin])).toEqual([['Arrival', 0], ['a', 2], ['b', 5], ['Dismissal', 10]])
  })
  it('turns minutes into clock times', () => {
    expect(clockAt('14:30', 7)).toBe('2:37')
    expect(clockAt('11:55', 10)).toBe('12:05')
    expect(clockAt('', 75)).toBe('+1:15')
  })
})
