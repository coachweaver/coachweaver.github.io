// Pep Rally Speed Dating: players review Game Bank games blind, 5 at a time, and mark each
// Keep, Revise or Scrap. Pure logic shared by the app, the speedDeal function and the tests.

export const ROUND_SIZE = 5
export const RESERVE_MS = 3 * 60 * 1000 // a dealt card is held for its player this long
export const GRACE_MS = 2 * 60 * 1000 // after time is up, End now appears this much later
export const DEFAULT_LENGTH_MIN = 7
export const NOTE_MAX = 140
export const MIN_REVIEWS = 3 // fewer than this and the verdict is "Needs more votes"

export type Choice = 'keep' | 'revise' | 'scrap'
export const CHOICES: Choice[] = ['keep', 'revise', 'scrap']
export const CHOICE_LABELS: Record<Choice, string> = { keep: 'Keep', revise: 'Revise', scrap: 'Scrap' }

export type Reason = 'familiar' | 'complex' | 'boring' | 'long'
export const REASONS: Reason[] = ['familiar', 'complex', 'boring', 'long']
export const REASON_LABELS: Record<Reason, string> = {
  familiar: 'Too familiar',
  complex: 'Too complex',
  boring: 'Boring to watch',
  long: 'Too long',
}

// A game as players see it on a card, plus its title for the round summary.
export type SpeedGame = {
  id: string
  title: string
  oneLiner: string
  howToWin: string
  howToPlay: string[]
  rules: string[]
  whoPlays: string
  seasonal: string | null
}

export type SessionStatus = 'lobby' | 'live' | 'ended'
export type SpeedSession = {
  status: SessionStatus
  lengthMin: number
  startedAtMs?: number | null
  createdBy: string
  playerCount?: number
}

export type Phase = 'lobby' | 'live' | 'grace' | 'over' | 'ended'

// Where the session is, from the server's stored start and the clock.
// live: new rounds can start. grace: time is up, players finish their round.
// over: the grace period has passed too, and End now shows without a confirm.
export function phaseOf(s: Pick<SpeedSession, 'status' | 'lengthMin' | 'startedAtMs'>, nowMs: number): Phase {
  if (s.status === 'ended') return 'ended'
  if (s.status === 'lobby' || s.startedAtMs == null) return 'lobby'
  const end = s.startedAtMs + s.lengthMin * 60_000
  if (nowMs < end) return 'live'
  if (nowMs < end + GRACE_MS) return 'grace'
  return 'over'
}

export function msLeft(s: Pick<SpeedSession, 'lengthMin' | 'startedAtMs'>, nowMs: number): number {
  if (s.startedAtMs == null) return s.lengthMin * 60_000
  return Math.max(0, s.startedAtMs + s.lengthMin * 60_000 - nowMs)
}

export function clockText(ms: number): string {
  const sec = Math.ceil(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

export type DealRecord = { uid: string; gameIds: string[]; reservedAtMs: number }
export type VoteRecord = { uid: string; gameId: string }

// Balanced dealing. Count each game's reviews, plus cards still held for someone who hasn't
// voted on them yet (for 3 minutes). Deal the player the games with the fewest, among those they
// haven't seen, breaking ties at random.
export function dealGames(opts: {
  gameIds: string[]
  uid: string
  votes: VoteRecord[]
  deals: DealRecord[]
  nowMs: number
  size?: number
  random?: () => number
}): string[] {
  const { gameIds, uid, votes, deals, nowMs, size = ROUND_SIZE, random = Math.random } = opts
  const load = new Map(gameIds.map((id) => [id, 0]))
  const voted = new Set(votes.map((v) => `${v.uid}|${v.gameId}`))
  for (const v of votes) if (load.has(v.gameId)) load.set(v.gameId, load.get(v.gameId)! + 1)
  for (const d of deals) {
    if (nowMs - d.reservedAtMs >= RESERVE_MS) continue
    for (const id of d.gameIds) if (load.has(id) && !voted.has(`${d.uid}|${id}`)) load.set(id, load.get(id)! + 1)
  }
  const seen = new Set<string>()
  for (const v of votes) if (v.uid === uid) seen.add(v.gameId)
  for (const d of deals) if (d.uid === uid) d.gameIds.forEach((id) => seen.add(id))
  const open = gameIds.filter((id) => !seen.has(id)).map((id) => ({ id, n: load.get(id)!, tie: random() }))
  open.sort((a, b) => a.n - b.n || a.tie - b.tie)
  return open.slice(0, size).map((g) => g.id)
}

export type Verdict = Choice | 'more'
export const VERDICT_LABELS: Record<Verdict, string> = { keep: 'Keep', revise: 'Revise', scrap: 'Scrap', more: 'Needs more votes' }

// Keep or Scrap at 60% or more, Revise otherwise, Needs more votes under 3 reviews.
export function verdictOf(t: Record<Choice, number>): Verdict {
  const n = t.keep + t.revise + t.scrap
  if (n < MIN_REVIEWS) return 'more'
  if (t.keep / n >= 0.6) return 'keep'
  if (t.scrap / n >= 0.6) return 'scrap'
  return 'revise'
}

export type FullVote = {
  uid: string
  name: string
  gameId: string
  choice: Choice
  reasons: Reason[]
  note: string
  round: number
  position: number
  seconds: number
  castAtMs: number | null
  sessionId: string
}

export type GameResult = {
  id: string
  title: string
  reviews: number
  tally: Record<Choice, number>
  verdict: Verdict
  reasons: [Reason, number][]
  notes: string[]
}

export function tallyGames(games: Pick<SpeedGame, 'id' | 'title'>[], votes: Pick<FullVote, 'gameId' | 'choice' | 'reasons' | 'note'>[]): GameResult[] {
  const by = new Map<string, GameResult>(
    games.map((g) => [g.id, { id: g.id, title: g.title, reviews: 0, tally: { keep: 0, revise: 0, scrap: 0 }, verdict: 'more', reasons: [], notes: [] }]),
  )
  const reasonCounts = new Map<string, Map<Reason, number>>()
  for (const v of votes) {
    const r = by.get(v.gameId)
    if (!r) continue
    r.reviews++
    r.tally[v.choice]++
    if (v.note?.trim()) r.notes.push(v.note.trim())
    const m = reasonCounts.get(v.gameId) ?? new Map<Reason, number>()
    for (const x of v.reasons ?? []) m.set(x, (m.get(x) ?? 0) + 1)
    reasonCounts.set(v.gameId, m)
  }
  for (const r of by.values()) {
    r.verdict = verdictOf(r.tally)
    r.reasons = [...(reasonCounts.get(r.id) ?? new Map<Reason, number>())].sort((a, b) => b[1] - a[1])
  }
  return [...by.values()]
}

export const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0)

// CSV that opens cleanly in Google Sheets: every cell quoted, quotes doubled, and cells that
// start like a formula get a leading apostrophe so a note can't run as one.
export function csv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return `"${s.replace(/"/g, '""')}"`
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

export function votesCsv(votes: FullVote[], titles: Map<string, string>): string {
  return csv([
    ['Game ID', 'Title', 'Player', 'Choice', 'Reasons', 'Note', 'Round', 'Card in round', 'Seconds on card', 'Time', 'Session'],
    ...[...votes]
      .sort((a, b) => (a.castAtMs ?? 0) - (b.castAtMs ?? 0))
      .map((v) => [
        v.gameId,
        titles.get(v.gameId) ?? '',
        v.name,
        CHOICE_LABELS[v.choice],
        v.reasons.map((r) => REASON_LABELS[r]).join('; '),
        v.note,
        v.round,
        v.position + 1,
        v.seconds,
        v.castAtMs ? new Date(v.castAtMs).toISOString() : '',
        v.sessionId,
      ]),
  ])
}

export function summaryCsv(results: GameResult[], overrides: Map<string, Choice>): string {
  return csv([
    ['Game ID', 'Title', 'Reviews', 'Keep', 'Revise', 'Scrap', 'Keep %', 'Revise %', 'Scrap %', 'Verdict', 'Host verdict', 'Top reasons', 'Notes'],
    ...results.map((r) => [
      r.id,
      r.title,
      r.reviews,
      r.tally.keep,
      r.tally.revise,
      r.tally.scrap,
      pct(r.tally.keep, r.reviews),
      pct(r.tally.revise, r.reviews),
      pct(r.tally.scrap, r.reviews),
      VERDICT_LABELS[r.verdict],
      overrides.has(r.id) ? CHOICE_LABELS[overrides.get(r.id)!] : '',
      r.reasons.map(([k, n]) => `${REASON_LABELS[k]} ×${n}`).join('; '),
      r.notes.join(' | '),
    ]),
  ])
}
