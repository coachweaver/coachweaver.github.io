import { describe, expect, it } from 'vitest'
import { clock, diffText, segmentTimes, totals } from './timing'

const segs = [
  { id: 'a', title: 'Open', minutes: 2 },
  { id: 'b', title: 'Game', minutes: 5 },
]

describe('rehearsal timing', () => {
  it('turns taps into per-segment times', () => {
    const t = segmentTimes(segs, 0, [130_000, 400_400])
    expect(t).toEqual([
      { segId: 'a', plannedSec: 120, actualSec: 130 },
      { segId: 'b', plannedSec: 300, actualSec: 270 },
    ])
    expect(totals(t)).toEqual({ planned: 420, actual: 400, diff: -20 })
  })
  it('handles a run stopped early', () => {
    expect(segmentTimes(segs, 0, [60_000])).toHaveLength(1)
  })
  it('formats times', () => {
    expect(clock(95)).toBe('1:35')
    expect(clock(-5)).toBe('−0:05')
    expect(diffText(20)).toBe('0:20 over')
    expect(diffText(-75)).toBe('1:15 under')
    expect(diffText(4)).toBe('On time')
  })
})
