// Kevin helps a crew member write a game card for the Game Bank. He sees only the card's own
// words and the crew principles: no names, no notes, no links. Suggestions are reformatting
// only, and the browser shows each one as Accept or Reject.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { z } from 'zod'
import { GAME_SUGGESTIBLE, LIMITS, checkGameReply, type CrewGameFields, type GameCoachReply } from '../../shared/gameDraft.js'
import { todayInSchool } from '../../shared/milestones.js'
import { giveBackAsk, takeAsk } from './coach.js'
import { COACH_MODEL, GAME_COACH_PROMPT } from './prompt.js'

const ReplySchema = z.object({
  message: z.string(),
  questions: z.array(z.string()),
  suggestions: z.array(z.object({ field: z.enum(GAME_SUGGESTIBLE), after: z.string() })),
})

export type GameModelCall = (input: object) => Promise<{ reply: GameCoachReply; inputTokens: number; outputTokens: number }>

export function gameClaudeCall(apiKey: string): GameModelCall {
  const client = new Anthropic({ apiKey })
  return async (input) => {
    const res = await client.beta.messages.parse({
      model: COACH_MODEL,
      max_tokens: 8000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(ReplySchema) },
      system: GAME_COACH_PROMPT,
      messages: [{ role: 'user', content: JSON.stringify(input) }],
    })
    if (res.stop_reason === 'refusal' || !res.parsed_output) {
      throw new HttpsError('unavailable', 'Kevin couldn’t answer that one. Try asking a different way.')
    }
    return { reply: res.parsed_output, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens }
  }
}

// Anyone in the club (members, officers, sponsors) on a verified school account.
export function canAskAboutGames(token: Record<string, unknown>, schoolDomain: string): boolean {
  const email = String(token.email ?? '').toLowerCase()
  if (token.email_verified !== true || email.split('@')[1] !== schoolDomain.toLowerCase()) return false
  return token.role === 'sponsor' || token.role === 'officer' || token.role === 'member'
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const lines = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => str(x, LIMITS.step)).filter(Boolean).slice(0, n) : [])

// Only the card's words go to the model. Notes and links stay behind.
export function gameInput(data: unknown) {
  const d = (data ?? {}) as Record<string, unknown>
  const g = (d.game ?? {}) as Record<string, unknown>
  const game: CrewGameFields = {
    title: str(g.title, LIMITS.title),
    oneLiner: str(g.oneLiner, LIMITS.oneLiner),
    howToWin: str(g.howToWin, LIMITS.howToWin),
    whoPlays: str(g.whoPlays, LIMITS.whoPlays),
    howToPlay: lines(g.howToPlay, LIMITS.maxSteps),
    rules: lines(g.rules, LIMITS.maxRules),
    links: [],
    notes: '',
  }
  return { game, question: str(d.question, 300) }
}

export async function askAboutGame(caller: { uid: string; token: Record<string, unknown> }, data: unknown, call: GameModelCall, schoolDomain: string, now = Date.now()) {
  if (!canAskAboutGames(caller.token, schoolDomain)) throw new HttpsError('permission-denied', 'Only Pit Crew members can ask Kevin about games.')
  const { game, question } = gameInput(data)
  if (!game.title && !game.oneLiner && game.howToPlay.length === 0) {
    throw new HttpsError('invalid-argument', 'Write a little of the game first, then ask Kevin.')
  }
  const db = getFirestore()
  const settings = (await db.doc('settings/app').get()).data() ?? {}
  const today = todayInSchool(new Date(now))
  if (!(await takeAsk(today, settings.coachDailyCap ?? 30))) {
    throw new HttpsError('resource-exhausted', 'Kevin is out of asks for today. He’s back at midnight.')
  }
  let result
  try {
    const { links: _l, notes: _n, ...words } = game
    result = await call({ game: words, principles: settings.coachingPrinciples ?? [], ...(question ? { question } : {}) })
  } catch (e) {
    await giveBackAsk(today)
    throw e instanceof HttpsError ? e : new HttpsError('unavailable', 'Kevin couldn’t answer right now. Try again in a minute.')
  }
  const reply = checkGameReply(result.reply, game)
  await db.collection('gameCoachLog').add({
    askedBy: caller.uid,
    gameId: typeof (data as Record<string, unknown>)?.gameId === 'string' ? String((data as Record<string, unknown>).gameId).slice(0, 100) : null,
    reply,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    createdAt: FieldValue.serverTimestamp(),
  })
  return reply
}
