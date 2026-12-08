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
  const counts = { votes: new Map([['g01', 3]]), uses: new Map([['g02', 2]]), mine: new Set(['g02']) }
  it('searches text', () => {
    expect(filterGames([a, b], { search: 'wrap', sort: 'az', mine: false }).map((g) => g.id)).toEqual(['g02'])
  })
  it('sorts by upvotes or uses, then by name', () => {
    expect(filterGames([b, a], { search: '', sort: 'votes', mine: false }, counts).map((g) => g.id)).toEqual(['g01', 'g02'])
    expect(filterGames([a, b], { search: '', sort: 'used', mine: false }, counts).map((g) => g.id)).toEqual(['g02', 'g01'])
  })
  it('shows only your upvotes', () => {
    expect(filterGames([a, b], { search: '', sort: 'az', mine: true }, counts).map((g) => g.id)).toEqual(['g02'])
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
