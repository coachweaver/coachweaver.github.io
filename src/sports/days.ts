// Game days. Every game on one date shares a theme ("Camo out"), its optional description and
// the entry fee, so they live in one doc per date, sportsDays/{YYYY-MM-DD}, apart from the games.
import { feeText } from './edits'
export const THEME_MAX = 40
export const THEME_NOTE_MAX = 300

export type SportsDay = { theme?: string; themeNote?: string; fee?: string }

// The day doc to save, or null when there's no theme and no fee (then the doc is deleted). A
// description with no theme has nothing to describe, so it goes too.
export function dayToSave(theme: string, note: string, fee: string): SportsDay | null {
  const t = theme.trim().replace(/\s+/g, ' ').slice(0, THEME_MAX)
  const f = feeText(fee)
  if (!t && !f) return null
  return { theme: t, themeNote: t ? note.trim().slice(0, THEME_NOTE_MAX) : '', fee: f }
}
