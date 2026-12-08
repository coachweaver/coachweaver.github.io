import { describe, expect, it } from 'vitest'
import { applySuggestion, checkGameReply, emptyGame, gameProblems, reelSite, tallyUpvotes, type CrewGameFields } from './gameDraft'

const good: CrewGameFields = {
  title: 'Cup Stack Showdown',
  oneLiner: 'Two grades race to stack cups into a pyramid.',
  howToWin: 'First full pyramid standing for three seconds wins.',
  whoPlays: 'One player from each grade',
  howToPlay: ['Line up at the table', 'Stack 10 cups on the whistle'],
  rules: ['One hand only'],
  links: ['https://www.tiktok.com/@x/video/1'],
  notes: '',
}

describe('gameProblems', () => {
  it('passes a complete game', () => expect(gameProblems(good)).toEqual([]))
  it('names every missing required field on a blank form', () => {
    const fields = new Set(gameProblems(emptyGame()).map((p) => p.field))
    expect([...fields].sort()).toEqual(['howToPlay', 'howToWin', 'oneLiner', 'rules', 'title', 'whoPlays'])
  })
  it('ignores blank steps, and wants at least two', () => {
    expect(gameProblems({ ...good, howToPlay: ['Only one', ' '] }).map((p) => p.field)).toEqual(['howToPlay'])
  })
  it('takes only reel links', () => {
    expect(gameProblems({ ...good, links: ['https://example.com/a'] }).map((p) => p.field)).toEqual(['links'])
    expect(gameProblems({ ...good, links: ['http://youtube.com/x'] }).map((p) => p.field)).toEqual(['links'])
  })
})

describe('reelSite', () => {
  it('names the site', () => {
    expect(reelSite('https://www.instagram.com/reel/abc')).toBe('Instagram')
    expect(reelSite('https://youtu.be/abc')).toBe('YouTube')
    expect(reelSite('https://vm.tiktok.com/abc')).toBe('TikTok')
    expect(reelSite('https://evil.com/?youtube.com/')).toBeNull()
  })
})

describe('Kevin on a game', () => {
  it('keeps only reformatting of fields that have words', () => {
    const r = checkGameReply(
      {
        message: ' Nice. ',
        questions: ['a?', 'b?', 'c?'],
        suggestions: [
          { field: 'howToPlay', after: 'Line up\nStack 10 cups\nHands up when done' },
          { field: 'title', after: 'Cup Stack Showdown' },
          { field: 'notes' as never, after: 'x' },
          { field: 'rules', after: 'a\nb\nc\nd' },
        ],
      },
      { ...good, oneLiner: '' },
    )
    expect(r.questions).toHaveLength(2)
    expect(r.suggestions.map((s) => s.field)).toEqual(['howToPlay'])
    expect(checkGameReply({ message: '', questions: [], suggestions: [{ field: 'oneLiner', after: 'New' }] }, { ...good, oneLiner: '' }).suggestions).toEqual([])
  })
  it('applies a list suggestion line by line', () => {
    expect(applySuggestion(good, { field: 'rules', after: 'One hand\nNo bumping' }).rules).toEqual(['One hand', 'No bumping'])
  })
})

it('counts each person once per game', () => {
  const t = tallyUpvotes([['a', 'b', 'a'], ['a'], []])
  expect(t.get('a')).toBe(2)
  expect(t.get('b')).toBe(1)
})
