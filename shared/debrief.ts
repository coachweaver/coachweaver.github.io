// The debrief: when it opens and closes, and how answers are checked and added up.
// Shared by the app (to show the form) and the submitDebrief function (which decides).
import { SCHOOL_TIME_ZONE, addDays } from './milestones.js'

export const MIN_ANSWERS = 3 // results stay hidden until this many members answer
export const TEXT_MAX = 500
export const DEFAULT_START = '15:00' // an event with no start time counts as after school
export const HOME_GAME_DEFAULT_MIN = 120

export const QUESTIONS = {
  q1: 'How high was the crowd’s energy?',
  q2: 'How ready did you feel for your part?',
  q3: 'How smooth were the transitions between segments?',
  best: 'Which segment landed best, and why?',
  change: 'What’s the first thing you’d change next time?',
} as const

export type ScoreKey = 'q1' | 'q2' | 'q3'
export const SCORE_KEYS: ScoreKey[] = ['q1', 'q2', 'q3']

export type DebriefAnswer = { q1: number; q2: number; q3: number; best: string; change: string }

// How far New York is ahead of UTC at this moment, in ms (negative: it's behind).
function schoolOffset(ms: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SCHOOL_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(ms))
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const wall = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'))
  return wall - Math.floor(ms / 60000) * 60000
}

// A clock time on a date in school time, as an exact moment. Handles daylight saving.
export function schoolTimeToMs(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const wall = Date.UTC(y, m - 1, d, hh, mm)
  let ms = wall - schoolOffset(wall)
  const again = schoolOffset(ms)
  if (wall - again !== ms) ms = wall - again
  return ms
}

type WindowEvent = { type: 'pepRally' | 'homeGame'; date: string; startTime?: string; phaseBoxes?: Record<string, number> }

// Opens when the event ends. Closes at the end of the "Debrief closes" milestone day.
export function debriefWindow(e: WindowEvent, rallyMin: number, closeDays: number) {
  const start = schoolTimeToMs(e.date, e.startTime || DEFAULT_START)
  const boxes = Object.values(e.phaseBoxes ?? {}).reduce((a, b) => a + (Number(b) || 0), 0)
  const length = e.type === 'pepRally' ? rallyMin : boxes || HOME_GAME_DEFAULT_MIN
  return {
    opensAt: start + length * 60000,
    closesAt: schoolTimeToMs(addDays(e.date, closeDays + 1), '00:00'),
  }
}

export type WindowState = 'notYet' | 'open' | 'closed'
export function windowState(w: { opensAt: number; closesAt: number }, now: number): WindowState {
  if (now < w.opensAt) return 'notYet'
  if (now >= w.closesAt) return 'closed'
  return 'open'
}

// Checks what the form sends. Returns the cleaned answer or the first problem in words.
export function checkAnswer(raw: unknown): { ok: true; answer: DebriefAnswer } | { ok: false; reason: string } {
  const r = (raw ?? {}) as Record<string, unknown>
  for (const k of SCORE_KEYS) {
    if (!Number.isInteger(r[k]) || (r[k] as number) < 1 || (r[k] as number) > 5) return { ok: false, reason: 'Pick a number from 1 to 5 for each question.' }
  }
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const best = text(r.best)
  const change = text(r.change)
  if (r.best !== undefined && typeof r.best !== 'string') return { ok: false, reason: 'Written answers must be text.' }
  if (r.change !== undefined && typeof r.change !== 'string') return { ok: false, reason: 'Written answers must be text.' }
  if (best.length > TEXT_MAX || change.length > TEXT_MAX) return { ok: false, reason: `Keep each written answer under ${TEXT_MAX} characters.` }
  return { ok: true, answer: { q1: r.q1 as number, q2: r.q2 as number, q3: r.q3 as number, best, change } }
}

// Puts a written answer at a random place, so the list's order says nothing about who wrote what.
export function insertShuffled<T>(list: T[], item: T, random = Math.random): T[] {
  const i = Math.floor(random() * (list.length + 1))
  return [...list.slice(0, i), item, ...list.slice(i)]
}

export function averages(sums: Record<ScoreKey, number>, count: number): Record<ScoreKey, number> | null {
  if (count < MIN_ANSWERS) return null
  return Object.fromEntries(SCORE_KEYS.map((k) => [k, Math.round((sums[k] / count) * 10) / 10])) as Record<ScoreKey, number>
}
