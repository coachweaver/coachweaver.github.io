// The Playbook: the club's shared notebook, and an archive that fills itself from past events
// and game-day themes. Pure functions, unit tested.

export type PlayKind = 'idea' | 'theme' | 'chant' | 'note' | 'link'
export const KINDS: { key: PlayKind; label: string; plural: string }[] = [
  { key: 'idea', label: 'Idea', plural: 'Ideas' },
  { key: 'theme', label: 'Theme', plural: 'Themes' },
  { key: 'chant', label: 'Chant', plural: 'Chants' },
  { key: 'note', label: 'Note', plural: 'Notes' },
  { key: 'link', label: 'Link', plural: 'Links' },
]
export const kindLabel = (k: PlayKind) => KINDS.find((x) => x.key === k)?.label ?? 'Note'

export type PlayEntry = { id: string; kind: PlayKind; title: string; details: string; link: string; createdBy: string; createdAtMs: number | null }

// One thing the club did: a past event, or a game day with a theme.
export type ArchiveItem = { key: string; date: string; title: string; detail: string; href?: string; kind: 'pepRally' | 'homeGame' | 'gameDay' }

export const LIMITS = { title: 80, details: 2000, link: 300 }

// School years run August to July. 2026-10-02 is in 2026-27.
export function schoolYearOf(date: string): string {
  const y = Number(date.slice(0, 4))
  const m = Number(date.slice(5, 7))
  const start = m >= 8 ? y : y - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

export function searchEntries(list: PlayEntry[], q: string, kind: PlayKind | 'all'): PlayEntry[] {
  const t = q.trim().toLowerCase()
  return list
    .filter((e) => kind === 'all' || e.kind === kind)
    .filter((e) => !t || [e.title, e.details, e.link].join(' ').toLowerCase().includes(t))
    .sort((a, b) => (b.createdAtMs ?? Infinity) - (a.createdAtMs ?? Infinity))
}

type Ev = { id: string; type: 'pepRally' | 'homeGame'; title: string; date: string; theme?: string; goals?: string[]; demo?: boolean }
type Day = { id: string; theme?: string; themeNote?: string }

// Everything already done, newest first, grouped by school year. Demo events are left out.
export function buildArchive(events: Ev[], days: Day[], today: string, q = ''): { year: string; items: ArchiveItem[] }[] {
  const items: ArchiveItem[] = [
    ...events
      .filter((e) => !e.demo && e.date < today)
      .map((e) => ({
        key: `e-${e.id}`,
        date: e.date,
        title: e.title,
        detail: [e.theme ? `Theme: ${e.theme}` : '', (e.goals ?? []).filter(Boolean).join('. ')].filter(Boolean).join('. '),
        href: `#/events/${e.id}`,
        kind: e.type,
      })),
    ...days
      .filter((d) => d.id < today && d.theme?.trim())
      .map((d) => ({ key: `d-${d.id}`, date: d.id, title: d.theme!.trim(), detail: d.themeNote?.trim() ?? '', kind: 'gameDay' as const })),
  ]
  const t = q.trim().toLowerCase()
  const found = items.filter((i) => !t || `${i.title} ${i.detail}`.toLowerCase().includes(t)).sort((a, b) => b.date.localeCompare(a.date))
  const years = new Map<string, ArchiveItem[]>()
  for (const i of found) years.set(schoolYearOf(i.date), [...(years.get(schoolYearOf(i.date)) ?? []), i])
  return [...years].map(([year, list]) => ({ year, items: list }))
}
