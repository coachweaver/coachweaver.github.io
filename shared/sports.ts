// The GMC Athletics schedule, read from the public grannyconger/sports repo. Its files are
// JavaScript, but we only ever read them as text and pull the JSON object out. Nothing from
// that repo runs on our site. Every field is checked before it's kept.

export type HomeAway = 'Home' | 'Away' | 'Neutral'

export type SportsGame = {
  date: string // YYYY-MM-DD
  sport: string
  kind: string // Game, Scrimmage, Match, Meet, Tournament
  opponent: string
  homeAway: HomeAway
  venue: string
  time: string // "6:00 PM", or '' when not set yet
  season: string
  team?: string // "JV", "Varsity" or "JV & Varsity", when the schedule says
  fee?: string // entry fee, added by hand: "$5", "Free"
}

type RawEvent = Record<string, unknown>

// Find the object literal that follows a marker, matching braces and skipping strings.
export function extractObject(text: string, marker: string): unknown {
  const at = text.indexOf(marker)
  if (at < 0) throw new Error(`Marker not found: ${marker}`)
  const start = text.indexOf('{', at + marker.length)
  if (start < 0) throw new Error('No object after marker')
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1))
  }
  throw new Error('Unclosed object')
}

const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// "vs Palmetto" and "at BMC" become "Palmetto" and "BMC".
export function opponentOf(event: string): string {
  return event.replace(/^(vs\.?|at|@)\s+/i, '').trim()
}

export function cleanGame(e: RawEvent): SportsGame | null {
  const date = str(e.date, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const sport = str(e.sport)
  if (!sport) return null
  const site = str(e.site)
  const homeAway: HomeAway = site === 'Home' || site === 'Away' ? site : 'Neutral'
  const time = str(e.time, 20)
  return {
    date,
    sport,
    kind: str(e.kind, 30) || 'Game',
    opponent: opponentOf(str(e.event, 120)),
    homeAway,
    venue: str(e.venue),
    time: /^\d{1,2}:\d{2}\s?(AM|PM)$/i.test(time) ? time.toUpperCase().replace(/\s?(AM|PM)$/, ' $1') : '',
    season: str(e.season, 20),
    ...(str(e.team, 30) ? { team: str(e.team, 30) } : {}),
  }
}

function events(obj: unknown): RawEvent[] {
  const list = (obj as { events?: unknown })?.events
  if (!Array.isArray(list)) throw new Error('No events list')
  return list.filter((x): x is RawEvent => !!x && typeof x === 'object')
}

// Minutes after midnight, for sorting. Games with no time yet sort last on their day.
export function minutesOf(time: string): number {
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(time)
  if (!m) return 24 * 60
  return ((Number(m[1]) % 12) + (m[3] === 'PM' ? 12 : 0)) * 60 + Number(m[2])
}

export type Schedule = { games: SportsGame[]; generated: string }

// The season schedule from index.html, with every sport the daily file covers swapped for
// the daily file's version (so nothing is listed twice).
export function buildSchedule(indexHtml: string, dailyJs: string): Schedule {
  const base = extractObject(indexHtml, 'window.GMC_ATHLETICS') as { generated?: unknown }
  const daily = extractObject(dailyJs, 'var W') as { generated?: unknown }
  const dailyGames = events(daily).map(cleanGame).filter((g): g is SportsGame => !!g)
  if (dailyGames.length === 0) throw new Error('The daily file has no games')
  const covered = new Set(dailyGames.map((g) => `${g.season}|${g.sport}`))
  const baseGames = events(base)
    .map(cleanGame)
    .filter((g): g is SportsGame => !!g && !covered.has(`${g.season}|${g.sport}`))
  const games = [...baseGames, ...dailyGames].sort(
    (a, b) => a.date.localeCompare(b.date) || minutesOf(a.time) - minutesOf(b.time) || a.sport.localeCompare(b.sport),
  )
  const generated = [str(base.generated, 10), str(daily.generated, 10)].filter(Boolean).sort().pop() ?? ''
  return { games, generated }
}

// Public files in the athletics repo. The AD's sheet is synced into winter.js daily.
export const SPORTS_SOURCE = {
  index: 'https://raw.githubusercontent.com/grannyconger/sports/main/index.html',
  daily: 'https://raw.githubusercontent.com/grannyconger/sports/main/winter.js',
}
