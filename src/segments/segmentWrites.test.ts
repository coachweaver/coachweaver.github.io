import { describe, expect, it } from 'vitest'
import { prepareSave } from './segmentWrites'
import type { Segment } from '../../shared/types'

const ready: Segment = {
  order: 1, type: 'hype', status: 'ready', title: 'Dance', ownerUid: 'u', minutes: 3, energy: 5, crowdRole: 'watch',
  crowdAction: 'Clap', transitionOut: 'MC', performers: 'Dance team', mediaNone: true, startCue: 'Lights',
}

describe('prepareSave', () => {
  it('keeps a Ready segment Ready when it stays complete', () => {
    const r = prepareSave(ready, { ...ready, title: ' Dance team  ' }, 2)
    expect(r.update.title).toBe('Dance team')
    expect(r.update.status).toBeUndefined()
    expect(r.droppedToNotReady).toEqual([])
  })
  it('moves a Ready segment back to Not ready when a field is emptied, and clears any override', () => {
    const r = prepareSave({ ...ready, overrideReason: 'ok' }, { ...ready, startCue: '' }, 2)
    expect(r.update.status).toBe('notReady')
    expect(r.update.overrideReason).toBe('')
    expect(r.droppedToNotReady).toEqual(['startCue'])
  })
  it('moves a Ready game back to Not ready when a new Game Bank game is picked', () => {
    const g = { ...ready, type: 'game', gameId: 'old' } as Segment
    const r = prepareSave(g, { ...g, gameId: 'new' }, 2)
    expect(r.update.status).toBe('notReady')
    expect(r.newGame).toBe(true)
  })
  it('drops blank steps and empty supply rows', () => {
    const game: Segment = { order: 1, type: 'game', status: 'notReady', howToPlay: ['a', ' ', ''], supplies: [{ item: '', qty: 1, bringerUid: '' }, { item: 'Cones', qty: 4, bringerUid: 'u' }] }
    const r = prepareSave(game, game, 2)
    expect(r.update.howToPlay).toEqual(['a'])
    expect(r.update.supplies).toEqual([{ item: 'Cones', qty: 4, bringerUid: 'u' }])
  })
})
