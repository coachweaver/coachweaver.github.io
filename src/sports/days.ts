// Game day themes. Every game on one date shares a theme ("Camo out") and an optional
// description, so they live in one doc per date, sportsDays/{YYYY-MM-DD}, apart from the games.
export const THEME_MAX = 40
export const THEME_NOTE_MAX = 300

export type SportsDay = { theme: string; themeNote?: string }

// The theme doc to save, or null when the theme is empty (then the doc is deleted). A
// description with no theme has nothing to describe, so it goes too.
export function dayToSave(theme: string, note: string): SportsDay | null {
  const t = theme.trim().replace(/\s+/g, ' ').slice(0, THEME_MAX)
  if (!t) return null
  return { theme: t, themeNote: note.trim().slice(0, THEME_NOTE_MAX) }
}
