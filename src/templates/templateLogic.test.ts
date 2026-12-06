import { describe, expect, it } from 'vitest'
import { copyOfSegment, segmentsFromSnapshot, snapshotSegments } from './templateLogic'
import type { Segment } from '../../shared/types'

const game: Segment = {
  type: 'game', order: 2, status: 'ready', title: 'Tug of war', ownerUid: 'u1', setupResetOwnerUid: 'u2', minutes: 4, energy: 5,
  supplies: [{ item: 'Rope', qty: 1, bringerUid: 'u3' }], readyBy: 'u1', overrideReason: 'ok', missingFields: [],
} as Segment
const info: Segment = { type: 'info', order: 1, status: 'notReady', title: 'Tickets', speaker: 'SGA', presenterUid: 'u4' } as Segment

describe('templates', () => {
  it('keeps content in show order and drops people and status', () => {
    const snap = snapshotSegments([game, info])
    expect(snap.map((s) => s.title)).toEqual(['Tickets', 'Tug of war'])
    const g = snap[1] as Record<string, unknown>
    expect(g.ownerUid).toBeUndefined()
    expect(g.setupResetOwnerUid).toBeUndefined()
    expect(g.status).toBeUndefined()
    expect(g.readyBy).toBeUndefined()
    expect(g.overrideReason).toBeUndefined()
    expect(g.missingFields).toBeUndefined()
    expect(g.supplies).toEqual([{ item: 'Rope', qty: 1, bringerUid: '' }])
    expect(game.supplies![0].bringerUid).toBe('u3') // the original is untouched
  })
  it('comes back Not ready with fresh order', () => {
    const segs = segmentsFromSnapshot(snapshotSegments([game, { ...info, phase: 'Halftime' }]), false)
    expect(segs.map((s) => [s.order, s.status, s.phase])).toEqual([[1, 'notReady', undefined], [2, 'notReady', undefined]])
  })
  it('copies a segment with its people but not its Ready status', () => {
    const c = copyOfSegment(game, 9) as Record<string, unknown>
    expect(c).toMatchObject({ title: 'Tug of war (copy)', ownerUid: 'u1', order: 9, status: 'notReady' })
    expect(c.overrideReason).toBeUndefined()
  })
})
