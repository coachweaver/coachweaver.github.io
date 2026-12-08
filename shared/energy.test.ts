import { describe, expect, it } from 'vitest'
import { energyWarnings } from './energy.js'
import type { Segment } from './types.js'

const rules = { openMin: 3, closeMin: 4, lowThreshold: 2 }
const s = (id: string, energy: number | undefined, type: Segment['type'] = 'hype'): Segment => ({ id, order: 1, type, status: 'notReady', energy, title: id })

describe('energy warnings', () => {
  it('a strong plan has none', () => {
    expect(energyWarnings([s('a', 4), s('b', 3), s('c', 5)], rules)).toEqual([])
  })
  it('flags a weak open and a weak close', () => {
    expect(energyWarnings([s('a', 2), s('b', 4), s('c', 3)], rules).map((w) => w.kind)).toEqual(['weakOpen', 'weakClose'])
  })
  it('flags two info segments in a row', () => {
    const w = energyWarnings([s('a', 4), s('i1', 3, 'info'), s('i2', 3, 'info'), s('z', 5)], rules)
    expect(w.map((x) => x.kind)).toEqual(['infoPair'])
    expect(w[0].segmentIds).toEqual(['i1', 'i2'])
  })
  it('flags two low segments in a row, at or below the threshold', () => {
    expect(energyWarnings([s('a', 4), s('b', 2), s('c', 1), s('d', 5)], rules).map((x) => x.kind)).toEqual(['lowPair'])
    expect(energyWarnings([s('a', 4), s('b', 3), s('c', 2), s('d', 5)], rules)).toEqual([])
  })
  it('reports a run of three low segments as one warning', () => {
    const w = energyWarnings([s('a', 4), s('b', 1), s('c', 2), s('d', 1), s('e', 5)], rules)
    expect(w.map((x) => x.kind)).toEqual(['lowPair'])
    expect(w[0].segmentIds).toEqual(['b', 'c', 'd'])
    expect(w[0].message).toBe('Three low-energy segments in a row: b, c and d.')
  })
  it('skips segments with no energy yet', () => {
    expect(energyWarnings([s('a', undefined), s('b', undefined)], rules)).toEqual([])
  })
})
