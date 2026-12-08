import { describe, expect, it } from 'vitest'
import { filterGames, parseGame, prefillFromGame } from './gameLogic'

const raw = {
  id: 'g01',
  title: 'Blind Shoe Grab',
  oneLiner: 'Guide your blindfolded partner to grab your shoe.',
  howToWin: 'First pair back wins.',
  howToPlay: ['One', 'Two', 'Three', 'Four'],
  rules: ['No touching.'],
  whoPlays: 'Pairs from each grade',
  seasonal: null,
  sourceYear: 2020,
  sourceDoc: 'https://docs.google.com/document/d/x/edit',
  sourceEditNote: null,
}

describe('parseGame', () => {
  it('splits the card from its source', () => {
    const p = parseGame(raw)!
    expect(p.game).toMatchObject({ id: 'g01', title: 'Blind Shoe Grab', seasonal: null })
    expect(p.game.howToPlay).toHaveLength(3)
    expect(p.game).not.toHaveProperty('sourceDoc')
    expect(p.source).toEqual({ sourceYear: 2020, sourceDoc: raw.sourceDoc, sourceEditNote: null })
  })
  it('skips entries without an id or title', () => {
    expect(parseGame({ ...raw, id: '' })).toBeNull()
    expect(parseGame({ ...raw, id: 'a/b' })).toBeNull()
    expect(parseGame(null)).toBeNull()
  })
})

describe('filterGames', () => {
  const a = parseGame(raw)!.game
  const b = parseGame({ ...raw, id: 'g02', title: 'Gift Wrap Race', oneLiner: 'Wrap a teacher.', seasonal: 'christmas' })!.game
  it('searches text and filters holiday games', () => {
    expect(filterGames([a, b], { search: 'wrap', holiday: 'any' }).map((g) => g.id)).toEqual(['g02'])
    expect(filterGames([a, b], { search: '', holiday: 'only' }).map((g) => g.id)).toEqual(['g02'])
    expect(filterGames([a, b], { search: '', holiday: 'none' }).map((g) => g.id)).toEqual(['g01'])
  })
})

describe('prefillFromGame', () => {
  it('fills title, steps, win and players, and links the game', () => {
    expect(prefillFromGame(parseGame(raw)!.game)).toEqual({
      title: 'Blind Shoe Grab',
      howToPlay: ['One', 'Two', 'Three'],
      winCondition: 'First pair back wins.',
      players: 'Pairs from each grade',
      gameId: 'g01',
    })
  })
})
