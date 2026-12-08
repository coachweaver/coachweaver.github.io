// The Game Bank: 68 games, each written as a short card (games.json, kept out of this public
// repo and loaded by scripts/importGames.ts). Pure functions, shared by the import script,
// the Library and the picker. Type-only imports, so node can run the script directly.
import type { Segment } from '../../shared/types'
import type { SpeedGame } from '../../shared/speed'

export type Game = SpeedGame

// Where a game came from. Sponsors only: gameSources/{id}.
export type GameSource = { sourceYear: number | null; sourceDoc: string; sourceEditNote: string | null }

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])

// One entry of games.json to a game and its source, or null when it's missing the basics.
export function parseGame(raw: unknown): { game: Game; source: GameSource } | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const id = str(r.id)
  const title = str(r.title)
  if (!id || !title || id.includes('/')) return null
  const seasonal = str(r.seasonal)
  return {
    game: {
      id,
      title,
      oneLiner: str(r.oneLiner),
      howToWin: str(r.howToWin),
      howToPlay: list(r.howToPlay).slice(0, 3),
      rules: list(r.rules).slice(0, 3),
      whoPlays: str(r.whoPlays),
      seasonal: seasonal || null,
    },
    source: {
      sourceYear: typeof r.sourceYear === 'number' ? r.sourceYear : null,
      sourceDoc: str(r.sourceDoc),
      sourceEditNote: str(r.sourceEditNote) || null,
    },
  }
}

// "christmas" becomes "Christmas".
export const holidayName = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export type GameFilter = { search: string; holiday: 'any' | 'only' | 'none' }

export function filterGames(games: Game[], f: GameFilter): Game[] {
  const q = f.search.trim().toLowerCase()
  const hay = (g: Game) => [g.title, g.oneLiner, g.whoPlays, g.howToWin, ...g.howToPlay].join(' ').toLowerCase()
  return games
    .filter((g) => !q || hay(g).includes(q))
    .filter((g) => f.holiday === 'any' || (f.holiday === 'only' ? !!g.seasonal : !g.seasonal))
    .sort((a, b) => a.title.localeCompare(b.title))
}

// Picking a game fills in a starting point. The segment stays Not ready: officers still
// fit the steps to the gym, name an owner and sort out supplies.
export function prefillFromGame(g: Game): Partial<Segment> {
  return {
    title: g.title,
    howToPlay: g.howToPlay.slice(0, 3),
    ...(g.howToWin ? { winCondition: g.howToWin } : {}),
    ...(g.whoPlays ? { players: g.whoPlays } : {}),
    gameId: g.id,
  }
}
