import { describe, expect, it } from 'vitest'
import { buildArchive, schoolYearOf, searchEntries, type PlayEntry } from './playbookLogic'

describe('schoolYearOf', () => {
  it('starts the year in August', () => {
    expect(schoolYearOf('2026-10-02')).toBe('2026-27')
    expect(schoolYearOf('2027-03-01')).toBe('2026-27')
    expect(schoolYearOf('2027-08-01')).toBe('2027-28')
    expect(schoolYearOf('2099-09-01')).toBe('2099-00')
  })
})

describe('searchEntries', () => {
  const e = (id: string, kind: PlayEntry['kind'], title: string, ms: number | null): PlayEntry => ({ id, kind, title, details: '', link: '', createdBy: 'u', createdAtMs: ms })
  const list = [e('a', 'idea', 'Glow sticks', 1), e('b', 'chant', 'We will rock you', 3), e('c', 'idea', 'Pajama day', null)]
  it('filters by kind and words, newest first with unsaved on top', () => {
    expect(searchEntries(list, '', 'all').map((x) => x.id)).toEqual(['c', 'b', 'a'])
    expect(searchEntries(list, '', 'idea').map((x) => x.id)).toEqual(['c', 'a'])
    expect(searchEntries(list, 'rock', 'all').map((x) => x.id)).toEqual(['b'])
  })
})

describe('buildArchive', () => {
  it('keeps only past, real events and themed game days, grouped by school year', () => {
    const out = buildArchive(
      [
        { id: 'e1', type: 'pepRally', title: 'Homecoming rally', date: '2026-10-02', theme: 'Neon', goals: ['Loud'] },
        { id: 'e2', type: 'homeGame', title: 'Senior night', date: '2027-02-10' },
        { id: 'e3', type: 'pepRally', title: 'Future', date: '2027-05-01' },
        { id: 'e4', type: 'pepRally', title: 'Demo', date: '2026-09-01', demo: true },
      ],
      [{ id: '2025-11-07', theme: 'Camo out', themeNote: 'Wear camo' }, { id: '2026-01-10', theme: '' }],
      '2027-03-01',
    )
    expect(out.map((y) => y.year)).toEqual(['2026-27', '2025-26'])
    expect(out[0].items.map((i) => i.title)).toEqual(['Senior night', 'Homecoming rally'])
    expect(out[0].items[1].detail).toBe('Theme: Neon. Loud')
    expect(out[1].items[0]).toMatchObject({ title: 'Camo out', kind: 'gameDay' })
  })
})
