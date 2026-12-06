// The Game Bank: one game per row of the "Games" sheet. Pure functions, shared by the
// import script and the picker. Type-only imports, so node can run the script directly.
import type { Segment } from '../../shared/types'

export type Level = 'low' | 'medium' | 'high'

export type Game = {
  id: string
  title: string
  url: string
  hook: string
  summary: string
  category: string
  playersMin: number | null
  playersMax: number | null
  durationMin: number | null
  setupMin: number | null
  energy: Level | null
  groupFormat: string
  prepEffort: Level | null
  materials: string
  supplies: string[]
  setupSteps: string[]
  instructions: string[]
  rules: string[]
  variations: string[]
  teacherTips: string[]
  notes: string
}

// What the picker filters on, kept small so all games fit in one document.
export type GameCard = Pick<Game, 'id' | 'title' | 'hook' | 'category' | 'playersMin' | 'playersMax' | 'durationMin' | 'energy' | 'prepEffort'> & { hasNotes: boolean }

type Cell = unknown

function text(v: Cell): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') {
    const o = v as { hyperlink?: string; text?: unknown; richText?: { text: string }[]; result?: unknown }
    if (o.hyperlink) return o.hyperlink
    if (o.richText) return o.richText.map((r) => r.text).join('')
    if (o.text !== undefined) return text(o.text)
    if (o.result !== undefined) return text(o.result)
  }
  return String(v).trim()
}

function num(v: Cell): number | null {
  const n = typeof v === 'number' ? v : Number(text(v))
  return Number.isFinite(n) && text(v) !== '' ? n : null
}

function level(v: Cell): Level | null {
  const s = text(v).toLowerCase()
  return s === 'low' || s === 'medium' || s === 'high' ? s : null
}

// One item per line, without bullets or numbering.
export function lines(v: Cell): string[] {
  return text(v)
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
}

// A row (column name to cell value) to a game, or null when the row isn't finished.
export function rowToGame(row: Record<string, Cell>): Game | null {
  if (text(row.status).toLowerCase() !== 'done') return null
  const id = text(row.docId)
  const title = text(row.title)
  if (!id || !title || id.includes('/')) return null
  return {
    id,
    title,
    url: text(row.url),
    hook: text(row.hook),
    summary: text(row.summary),
    category: text(row.category),
    // A 0 in the sheet means nobody filled it in, so it counts as unknown.
    playersMin: num(row.playersMin) || null,
    playersMax: num(row.playersMax) || null,
    durationMin: num(row.durationMin) || null,
    setupMin: num(row.setupMin),
    energy: level(row.energy),
    groupFormat: text(row.groupFormat),
    prepEffort: level(row.prepEffort),
    materials: text(row.materials),
    supplies: lines(row.supplies),
    setupSteps: lines(row.setupSteps),
    instructions: lines(row.instructions),
    rules: lines(row.rules),
    variations: lines(row.variations),
    teacherTips: lines(row.teacherTips),
    notes: text(row.notes),
  }
}

export function toCard(g: Game): GameCard {
  return {
    id: g.id,
    title: g.title,
    hook: g.hook.length > 160 ? `${g.hook.slice(0, 157).trimEnd()}…` : g.hook,
    category: g.category,
    playersMin: g.playersMin,
    playersMax: g.playersMax,
    durationMin: g.durationMin,
    energy: g.energy,
    prepEffort: g.prepEffort,
    hasNotes: g.notes.length > 0,
  }
}

// "2020 | Blind Shoe Grab" becomes "Blind Shoe Grab".
export function cleanTitle(t: string): string {
  return t.replace(/^\s*\d{4}\s*\|\s*/, '').trim()
}

export type GameFilter = { search: string; energy: Level | ''; prep: Level | ''; players: number | null; maxMinutes: number | null }

const PREP_RANK: Record<Level, number> = { low: 0, medium: 1, high: 2 }

export function filterGames(cards: GameCard[], f: GameFilter): GameCard[] {
  const q = f.search.trim().toLowerCase()
  return cards
    .filter((c) => !q || c.title.toLowerCase().includes(q) || c.hook.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
    .filter((c) => !f.energy || c.energy === f.energy)
    // Prep is "at most": picking medium also shows the low-prep games.
    .filter((c) => !f.prep || (c.prepEffort !== null && PREP_RANK[c.prepEffort] <= PREP_RANK[f.prep]))
    .filter((c) => f.players === null || ((c.playersMin ?? 0) <= f.players && (c.playersMax ?? Infinity) >= f.players))
    .filter((c) => f.maxMinutes === null || (c.durationMin !== null && c.durationMin <= f.maxMinutes))
    .sort((a, b) => cleanTitle(a.title).localeCompare(cleanTitle(b.title)))
}

// Picking a game fills in a starting point. The segment stays Not ready: officers still
// rewrite the steps for a gym full of people, name a win condition and assign supplies.
export function prefillFromGame(g: Game, maxSupplies: number): Partial<Segment> {
  const supplies = g.supplies.slice(0, maxSupplies).map((item) => ({ item, qty: 1, bringerUid: '' }))
  return {
    title: cleanTitle(g.title),
    howToPlay: g.instructions.slice(0, 3),
    ...(supplies.length ? { supplies, suppliesNone: false } : {}),
    gameId: g.id,
  }
}
