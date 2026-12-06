import { describe, expect, it } from 'vitest'
import { cleanTitle, filterGames, lines, prefillFromGame, rowToGame, toCard, type GameCard } from './gameLogic'

const row = {
  docId: 'abc123', title: '2020 | Blind Shoe Grab', status: 'done',
  url: { text: 'link', hyperlink: 'https://docs.google.com/document/d/abc123/edit' },
  hook: 'Find the shoe', summary: 'A game', category: 'icebreaker',
  playersMin: 4, playersMax: 20, durationMin: 15, setupMin: 10, energy: 'High', groupFormat: 'small groups', prepEffort: 'low',
  materials: 'Blindfolds, Shoes', supplies: 'Blindfolds\nCones\n', instructions: '1. Pair up\n2. Blindfold one\n3. Guide them\n4. Race back',
  rules: '- Stay 6 feet apart', variations: null, teacherTips: 'Watch for collisions', notes: 'Adapt the pairing rules',
}

describe('rowToGame', () => {
  it('maps a finished row', () => {
    const g = rowToGame(row)!
    expect(g).toMatchObject({ id: 'abc123', url: 'https://docs.google.com/document/d/abc123/edit', energy: 'high', prepEffort: 'low', playersMax: 20 })
    expect(g.instructions).toEqual(['Pair up', 'Blindfold one', 'Guide them', 'Race back'])
    expect(g.rules).toEqual(['Stay 6 feet apart'])
    expect(g.variations).toEqual([])
    expect(g.supplies).toEqual(['Blindfolds', 'Cones'])
  })
  it('treats a 0 length or player count as unknown', () => {
    expect(rowToGame({ ...row, durationMin: 0, playersMin: 0 })).toMatchObject({ durationMin: null, playersMin: null })
  })
  it('skips unfinished rows', () => {
    expect(rowToGame({ ...row, status: 'error' })).toBeNull()
    expect(rowToGame({ ...row, docId: '' })).toBeNull()
  })
  it('splits lines and drops bullets', () => {
    expect(lines('• one\n\n* two\n3) three')).toEqual(['one', 'two', 'three'])
  })
})

describe('picker', () => {
  const g = rowToGame(row)!
  const cards: GameCard[] = [
    toCard(g),
    { ...toCard(g), id: 'b', title: 'Cup stack', energy: 'medium', prepEffort: 'medium', durationMin: 5, playersMin: 2, playersMax: 6 },
    { ...toCard(g), id: 'c', title: 'Big build', energy: 'high', prepEffort: 'high', durationMin: 4, playersMin: null, playersMax: null },
  ]
  const none = { search: '', energy: '' as const, prep: '' as const, players: null, maxMinutes: null }
  it('filters by minutes, energy, prep and players', () => {
    expect(filterGames(cards, { ...none, maxMinutes: 5 }).map((c) => c.id)).toEqual(['c', 'b'])
    expect(filterGames(cards, { ...none, energy: 'high' }).map((c) => c.id)).toEqual(['c', 'abc123'])
    expect(filterGames(cards, { ...none, prep: 'medium' }).map((c) => c.id)).toEqual(['abc123', 'b'])
    expect(filterGames(cards, { ...none, players: 10 }).map((c) => c.id)).toEqual(['c', 'abc123'])
    expect(filterGames(cards, { ...none, search: 'cup' }).map((c) => c.id)).toEqual(['b'])
  })
  it('prefills a starting point', () => {
    expect(cleanTitle('2020 | Blind Shoe Grab')).toBe('Blind Shoe Grab')
    const p = prefillFromGame(g, 6)
    expect(p).toMatchObject({ title: 'Blind Shoe Grab', howToPlay: ['Pair up', 'Blindfold one', 'Guide them'], gameId: 'abc123' })
    expect(p.supplies).toEqual([{ item: 'Blindfolds', qty: 1, bringerUid: '' }, { item: 'Cones', qty: 1, bringerUid: '' }])
  })
})
