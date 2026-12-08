import { describe, expect, it } from 'vitest'
import { GRACE_MS, RESERVE_MS, csv, dealGames, phaseOf, tallyGames, verdictOf, type DealRecord, type VoteRecord } from './speed'

const ids = Array.from({ length: 68 }, (_, i) => `g${String(i + 1).padStart(2, '0')}`)

// A seeded random, so the simulation is the same every run.
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

describe('dealGames', () => {
  it('deals 5 unseen games, the least reviewed first', () => {
    const votes: VoteRecord[] = ids.slice(0, 60).map((gameId) => ({ uid: 'other', gameId }))
    const hand = dealGames({ gameIds: ids, uid: 'me', votes, deals: [], nowMs: 0 })
    expect(hand).toHaveLength(5)
    hand.forEach((id) => expect(ids.slice(60)).toContain(id))
  })

  it('counts fresh reservations but not expired ones', () => {
    const deals: DealRecord[] = [{ uid: 'a', gameIds: ids.slice(0, 63), reservedAtMs: 0 }]
    const fresh = dealGames({ gameIds: ids, uid: 'me', votes: [], deals, nowMs: 1000 })
    expect(fresh.sort()).toEqual(ids.slice(63).sort())
    const stale = dealGames({ gameIds: ids, uid: 'me', votes: [], deals, nowMs: RESERVE_MS + 1, random: () => 0 })
    expect(stale).toHaveLength(5)
  })

  it('never deals a game the player has seen, and deals what is left at the end', () => {
    const votes = ids.slice(0, 66).map((gameId) => ({ uid: 'me', gameId }))
    expect(dealGames({ gameIds: ids, uid: 'me', votes, deals: [], nowMs: 0 }).sort()).toEqual(['g67', 'g68'])
    const all = ids.map((gameId) => ({ uid: 'me', gameId }))
    expect(dealGames({ gameIds: ids, uid: 'me', votes: all, deals: [], nowMs: 0 })).toEqual([])
  })

  it('keeps 20 players over 7 minutes within 2 reviews of the lowest game', () => {
    const random = seeded(42)
    const votes: VoteRecord[] = []
    const deals: DealRecord[] = []
    // Each player plays rounds of about 100 to 140 seconds, starting a little apart.
    const players = Array.from({ length: 20 }, (_, i) => ({ uid: `p${i}`, next: i * 3000, pace: 100_000 + random() * 40_000 }))
    const end = 7 * 60_000
    for (let t = 0; t < end; t += 1000) {
      for (const p of players) {
        if (t < p.next) continue
        const hand = dealGames({ gameIds: ids, uid: p.uid, votes, deals, nowMs: t, random })
        deals.push({ uid: p.uid, gameIds: hand, reservedAtMs: t })
        hand.forEach((gameId) => votes.push({ uid: p.uid, gameId }))
        p.next = t + p.pace
      }
    }
    const counts = ids.map((id) => votes.filter((v) => v.gameId === id).length)
    expect(votes.length).toBeGreaterThan(250)
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(2)
  })
})

describe('phaseOf', () => {
  const s = { status: 'live' as const, lengthMin: 7, startedAtMs: 0 }
  it('runs live, then grace, then over', () => {
    expect(phaseOf(s, 60_000)).toBe('live')
    expect(phaseOf(s, 7 * 60_000)).toBe('grace')
    expect(phaseOf(s, 7 * 60_000 + GRACE_MS)).toBe('over')
    expect(phaseOf({ ...s, status: 'ended' }, 0)).toBe('ended')
    expect(phaseOf({ ...s, status: 'lobby', startedAtMs: null }, 0)).toBe('lobby')
  })
})

describe('verdictOf', () => {
  it('follows the 60% rule and needs 3 reviews', () => {
    expect(verdictOf({ keep: 2, revise: 0, scrap: 0 })).toBe('more')
    expect(verdictOf({ keep: 3, revise: 2, scrap: 0 })).toBe('keep')
    expect(verdictOf({ keep: 1, revise: 1, scrap: 3 })).toBe('scrap')
    expect(verdictOf({ keep: 2, revise: 1, scrap: 2 })).toBe('revise')
  })
})

describe('tallyGames', () => {
  it('counts choices, reasons and notes per game', () => {
    const r = tallyGames(
      [{ id: 'g1', title: 'One' }],
      [
        { gameId: 'g1', choice: 'scrap', reasons: ['long', 'boring'], note: 'Too slow' },
        { gameId: 'g1', choice: 'revise', reasons: ['long'], note: '' },
        { gameId: 'g1', choice: 'keep', reasons: [], note: '' },
      ],
    )[0]
    expect(r.reviews).toBe(3)
    expect(r.tally).toEqual({ keep: 1, revise: 1, scrap: 1 })
    expect(r.reasons[0]).toEqual(['long', 2])
    expect(r.notes).toEqual(['Too slow'])
    expect(r.verdict).toBe('revise')
  })
})

describe('csv', () => {
  it('quotes cells and defuses formulas', () => {
    expect(csv([['a "b"', '=SUM(1)', 3]])).toBe('"a ""b""","\'=SUM(1)","3"\r\n')
  })
})
