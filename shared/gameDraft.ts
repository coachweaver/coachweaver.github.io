// Games the crew adds to the Game Bank. Anyone in the club writes one. It stays a draft until
// an officer or sponsor approves it. Pure functions, shared by the form, the rules tests and Kevin.

export const LIMITS = {
  title: 60,
  oneLiner: 140,
  howToWin: 140,
  whoPlays: 100,
  step: 160,
  notes: 1000,
  link: 300,
  minSteps: 2,
  maxSteps: 3,
  minRules: 1,
  maxRules: 3,
  maxLinks: 3,
} as const

export type CrewGameFields = {
  title: string
  oneLiner: string
  howToWin: string
  whoPlays: string
  howToPlay: string[]
  rules: string[]
  links: string[]
  notes: string
}

export type CrewGameStatus = 'draft' | 'approved'

export const emptyGame = (): CrewGameFields => ({
  title: '',
  oneLiner: '',
  howToWin: '',
  whoPlays: '',
  howToPlay: ['', ''],
  rules: [''],
  links: [],
  notes: '',
})

// Reels and videos the crew pastes for context. Only these sites, so a link is always a clip.
const REEL = /^https:\/\/(www\.|m\.|vm\.)?(instagram\.com|youtube\.com|youtu\.be|tiktok\.com)\/\S*$/i

export function reelSite(url: string): 'Instagram' | 'YouTube' | 'TikTok' | null {
  const u = url.trim()
  if (!REEL.test(u)) return null
  if (/instagram\.com/i.test(u)) return 'Instagram'
  if (/tiktok\.com/i.test(u)) return 'TikTok'
  return 'YouTube'
}

// Trims every field and drops empty steps, rules and links, ready to save.
export function cleanGame(g: CrewGameFields): CrewGameFields {
  const list = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean)
  return {
    title: g.title.trim(),
    oneLiner: g.oneLiner.trim(),
    howToWin: g.howToWin.trim(),
    whoPlays: g.whoPlays.trim(),
    howToPlay: list(g.howToPlay),
    rules: list(g.rules),
    links: list(g.links),
    notes: g.notes.trim(),
  }
}

// What still stops the game from saving, in plain words, each with the field to jump to.
export function gameProblems(raw: CrewGameFields): { field: keyof CrewGameFields; text: string }[] {
  const g = cleanGame(raw)
  const out: { field: keyof CrewGameFields; text: string }[] = []
  const need = (field: keyof CrewGameFields, ok: boolean, text: string) => {
    if (!ok) out.push({ field, text })
  }
  need('title', !!g.title, 'Give the game a name.')
  need('title', g.title.length <= LIMITS.title, `Keep the name under ${LIMITS.title} characters.`)
  need('oneLiner', !!g.oneLiner, 'Add a one-liner that sells the game.')
  need('oneLiner', g.oneLiner.length <= LIMITS.oneLiner, `Keep the one-liner under ${LIMITS.oneLiner} characters.`)
  need('howToWin', !!g.howToWin, 'Say in one line how you win.')
  need('howToWin', g.howToWin.length <= LIMITS.howToWin, `Keep how you win under ${LIMITS.howToWin} characters.`)
  need('whoPlays', !!g.whoPlays, 'Say who plays.')
  need('whoPlays', g.whoPlays.length <= LIMITS.whoPlays, `Keep who plays under ${LIMITS.whoPlays} characters.`)
  need('howToPlay', g.howToPlay.length >= LIMITS.minSteps, `Write at least ${LIMITS.minSteps} steps for how to play.`)
  need('howToPlay', g.howToPlay.length <= LIMITS.maxSteps, `Use at most ${LIMITS.maxSteps} steps.`)
  need('howToPlay', g.howToPlay.every((s) => s.length <= LIMITS.step), `Keep each step under ${LIMITS.step} characters.`)
  need('rules', g.rules.length >= LIMITS.minRules, 'Add at least one rule.')
  need('rules', g.rules.length <= LIMITS.maxRules, `Use at most ${LIMITS.maxRules} rules.`)
  need('rules', g.rules.every((s) => s.length <= LIMITS.step), `Keep each rule under ${LIMITS.step} characters.`)
  need('links', g.links.length <= LIMITS.maxLinks, `Add at most ${LIMITS.maxLinks} links.`)
  need('links', g.links.every((l) => l.length <= LIMITS.link && reelSite(l) !== null), 'Links must be Instagram, YouTube or TikTok, starting with https://.')
  need('notes', g.notes.length <= LIMITS.notes, `Keep notes under ${LIMITS.notes} characters.`)
  return out
}

// Fields Kevin may reformat on a game. He never writes new content into an empty one.
export const GAME_SUGGESTIBLE = ['title', 'oneLiner', 'howToWin', 'whoPlays', 'howToPlay', 'rules'] as const
export type GameSuggestField = (typeof GAME_SUGGESTIBLE)[number]
export type GameSuggestion = { field: GameSuggestField; after: string }
export type GameCoachReply = { message: string; questions: string[]; suggestions: GameSuggestion[] }

// Drops anything Kevin isn't allowed to do: more than 2 questions, unknown fields, filling an
// empty field, or a suggestion that changes nothing. Lists come back one item per line.
export function checkGameReply(reply: GameCoachReply, g: CrewGameFields): GameCoachReply {
  const current = (f: GameSuggestField) => (Array.isArray(g[f]) ? (g[f] as string[]).filter((x) => x.trim()).join('\n') : (g[f] as string)).trim()
  const max = (f: GameSuggestField) => (f === 'howToPlay' ? LIMITS.maxSteps : f === 'rules' ? LIMITS.maxRules : 1)
  return {
    message: reply.message.trim(),
    questions: reply.questions.map((q) => q.trim()).filter(Boolean).slice(0, 2),
    suggestions: reply.suggestions
      .filter((s) => (GAME_SUGGESTIBLE as readonly string[]).includes(s.field))
      .map((s) => ({ field: s.field, after: s.after.trim() }))
      .filter((s) => s.after && current(s.field) && s.after !== current(s.field))
      .filter((s) => s.after.split('\n').filter((x) => x.trim()).length <= max(s.field)),
  }
}

// Applies an accepted suggestion to the form. Lists split on new lines.
export function applySuggestion(g: CrewGameFields, s: GameSuggestion): CrewGameFields {
  if (s.field === 'howToPlay' || s.field === 'rules') {
    return { ...g, [s.field]: s.after.split('\n').map((x) => x.trim()).filter(Boolean) }
  }
  return { ...g, [s.field]: s.after }
}

// Upvote tally across everyone's lists, by game id.
export function tallyUpvotes(lists: string[][]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of lists) for (const id of new Set(l)) m.set(id, (m.get(id) ?? 0) + 1)
  return m
}
