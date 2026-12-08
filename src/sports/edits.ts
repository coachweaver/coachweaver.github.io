// Hand edits to the sports schedule. The sync rewrites sports/schedule twice a day, so edits
// live apart, in sportsEdits, and are laid over the synced games here whenever the page shows
// them. The sync never touches an edit. Pure, so it is easy to test.
import { minutesOf, type SportsGame } from '../../shared/sports'

export type GameStatus = 'scheduled' | 'canceled' | 'postponed' | 'hidden'
export const STATUS_WORDS: Record<GameStatus, string> = { scheduled: 'Scheduled', canceled: 'Canceled', postponed: 'Postponed', hidden: 'Hidden' }

// One edit: the whole game as it should show. `replaces` names the synced game it stands in
// for, or is null for a game someone added by hand.
export type SportsEdit = { replaces: string | null; game: SportsGame; status: GameStatus }

export type ShownGame = SportsGame & {
  status: GameStatus
  source: 'synced' | 'edited' | 'added'
  editId?: string
  baseKey: string // the synced game's key, or the edit id for an added game
}

// The time isn't part of it, so an edit still finds its game after a time change on either side.
export function editKey(g: Pick<SportsGame, 'date' | 'sport' | 'opponent' | 'team'>): string {
  return [g.date, g.sport, g.opponent, g.team ?? ''].join('|')
}

// Firestore ids can't hold a slash.
export const editDocId = (key: string) => encodeURIComponent(key)

export function mergeSchedule(games: SportsGame[], edits: (SportsEdit & { id: string })[], showHidden: boolean): ShownGame[] {
  const byKey = new Map<string, SportsEdit & { id: string }>()
  for (const e of edits) if (e.replaces) byKey.set(e.replaces, e)
  const out: ShownGame[] = []
  for (const g of games) {
    const key = editKey(g)
    const e = byKey.get(key)
    out.push(e ? { ...e.game, status: e.status, source: 'edited', editId: e.id, baseKey: key } : { ...g, status: 'scheduled', source: 'synced', baseKey: key })
  }
  for (const e of edits) if (!e.replaces) out.push({ ...e.game, status: e.status, source: 'added', editId: e.id, baseKey: e.id })
  return out
    .filter((g) => showHidden || g.status !== 'hidden')
    .sort((a, b) => a.date.localeCompare(b.date) || minutesOf(a.time) - minutesOf(b.time) || a.sport.localeCompare(b.sport))
}

// What the edit form works on. Times are 24-hour for the time input.
export type GameDraft = {
  date: string
  time: string // HH:MM or ''
  sport: string
  opponent: string
  homeAway: SportsGame['homeAway']
  venue: string
  team: '' | 'JV' | 'Varsity' | 'JV & Varsity'
  status: GameStatus
  fee: string
}

export function draftFrom(g: ShownGame | null): GameDraft {
  if (!g) return { date: '', time: '', sport: '', opponent: '', homeAway: 'Home', venue: 'GMC', team: '', status: 'scheduled', fee: '' }
  const team = (['JV', 'Varsity', 'JV & Varsity'] as const).find((t) => t.toLowerCase() === (g.team ?? '').toLowerCase()) ?? (/^varsity/i.test(g.team ?? '') ? 'Varsity' : '')
  return { date: g.date, time: to24(g.time), sport: g.sport, opponent: g.opponent, homeAway: g.homeAway, venue: g.venue, team, status: g.status, fee: g.fee ?? '' }
}

function to24(time: string): string {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(time)
  if (!m) return ''
  return `${String((Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${m[2]}`
}

export function to12(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!m) return ''
  const h = Number(m[1])
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`
}

export function checkDraft(d: GameDraft): string[] {
  const p: string[] = []
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) p.push('Pick the date.')
  if (!d.sport.trim()) p.push('Pick the sport.')
  if (!d.opponent.trim()) p.push('Name the opponent or the meet.')
  if (d.homeAway !== 'Home' && !d.venue.trim()) p.push('Say where it is.')
  return p
}

// The game to save, built on the original so fields the form doesn't show (season, kind) stay.
export function gameFrom(d: GameDraft, base: SportsGame | null): SportsGame {
  return {
    season: base?.season ?? '',
    kind: base?.kind ?? 'Game',
    date: d.date,
    time: to12(d.time),
    sport: d.sport.trim().slice(0, 80),
    opponent: d.opponent.trim().slice(0, 120),
    homeAway: d.homeAway,
    venue: (d.homeAway === 'Home' ? d.venue.trim() || 'GMC' : d.venue.trim()).slice(0, 80),
    ...(d.team ? { team: d.team } : {}),
    ...(feeText(d.fee) ? { fee: feeText(d.fee) } : {}),
  }
}

// Whatever people type for a fee, shown one way: "5", "$5.00" and "5 dollars" become "$5",
// "5.5" becomes "$5.50", "0" and "free" become "Free". Anything else stays as typed.
export function feeText(input: string): string {
  const t = input.trim().replace(/\s+/g, ' ')
  if (!t) return ''
  if (/^(free|\$?0+(\.0+)?)$/i.test(t)) return 'Free'
  const m = /^\$?\s*(\d{1,4})(?:\.(\d{1,2}))?\s*(dollars?)?$/i.exec(t)
  if (m) return m[2] && Number(m[2]) > 0 ? `$${m[1]}.${m[2].padEnd(2, '0')}` : `$${m[1]}`
  return t.slice(0, 20)
}
