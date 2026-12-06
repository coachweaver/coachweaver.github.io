import { describe, expect, it } from 'vitest'
import { computeSummary, homeGamePhases, inShowOrder, pepRallyClock } from './clock.js'
import type { Segment } from './types.js'

const s = (minutes: number, extra: Partial<Segment> = {}): Segment => ({ order: 1, type: 'hype', status: 'notReady', minutes, ...extra })

describe('pep rally clock', () => {
  it('adds up minutes and flags going over', () => {
    expect(pepRallyClock([s(10), s(12)], 27)).toEqual({ used: 22, available: 27, over: false, left: 5 })
    expect(pepRallyClock([s(20), s(8)], 27).over).toBe(true)
    expect(pepRallyClock([s(27)], 27).over).toBe(false)
  })
})

describe('home game phases', () => {
  it('checks each phase against its own box', () => {
    const phases = homeGamePhases([s(6, { phase: 'Pregame' }), s(5, { phase: 'Pregame' }), s(4, { phase: 'Halftime' })], {
      Pregame: 10,
      Breaks: 4,
      Halftime: 10,
      Postgame: 5,
    })
    expect(phases.find((p) => p.phase === 'Pregame')).toEqual({ phase: 'Pregame', used: 11, box: 10, over: true })
    expect(phases.find((p) => p.phase === 'Halftime')?.over).toBe(false)
  })
})

describe('show order and summary', () => {
  it('sorts by phase, then order', () => {
    const list = [s(1, { phase: 'Halftime', order: 1, id: 'h' }), s(1, { phase: 'Pregame', order: 2, id: 'p2' }), s(1, { phase: 'Pregame', order: 1, id: 'p1' })]
    expect(inShowOrder(list).map((x) => x.id)).toEqual(['p1', 'p2', 'h'])
  })
  it('summarizes a pep rally', () => {
    expect(computeSummary({ type: 'pepRally' }, [s(10, { status: 'ready' }), s(20)], 27)).toEqual({
      minutesUsed: 30,
      segmentsReady: 1,
      segmentsTotal: 2,
      overClock: true,
    })
  })
  it('summarizes a home game by its boxes', () => {
    const boxes = { Pregame: 10, Breaks: 4, Halftime: 10, Postgame: 5 }
    expect(computeSummary({ type: 'homeGame', phaseBoxes: boxes }, [s(5, { phase: 'Breaks' })], 27).overClock).toBe(true)
    expect(computeSummary({ type: 'homeGame', phaseBoxes: boxes }, [s(4, { phase: 'Breaks' })], 27).overClock).toBe(false)
  })
})
