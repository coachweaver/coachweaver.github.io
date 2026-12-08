// Kevin on games, against the Firestore emulator with a fake model that records what would be
// sent to Claude. Skipped unless FIRESTORE_EMULATOR_HOST is set.
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { beforeAll, describe, expect, it } from 'vitest'
import { askAboutGame, canAskAboutGames, gameInput, type GameModelCall } from './gameCoach.js'

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST
const DOMAIN = 'school.test'
const token = (role?: string) => ({ email: `x@${DOMAIN}`, email_verified: true, ...(role ? { role } : {}) })

describe('who can ask', () => {
  it('lets every club member ask, but not viewers', () => {
    expect(canAskAboutGames(token('member'), DOMAIN)).toBe(true)
    expect(canAskAboutGames(token('officer'), DOMAIN)).toBe(true)
    expect(canAskAboutGames(token(), DOMAIN)).toBe(false)
    expect(canAskAboutGames({ ...token('member'), email: 'x@gmail.com' }, DOMAIN)).toBe(false)
  })
  it('sends only the card words', () => {
    const { game } = gameInput({ game: { title: 'Cup', notes: 'Ask Jordan Smith', links: ['https://youtu.be/x'], howToPlay: ['a', 'b', 'c', 'd'] } })
    expect(game.notes).toBe('')
    expect(game.links).toEqual([])
    expect(game.howToPlay).toHaveLength(3)
  })
})

describe.skipIf(!onEmulator)('askAboutGame', () => {
  beforeAll(async () => {
    if (!getApps().length) initializeApp({ projectId: 'demo-pit-crew' })
    await getFirestore().doc('settings/app').set({ schoolDomain: DOMAIN, coachDailyCap: 30, coachingPrinciples: ['Everyone has a job'] })
  })
  it('never sends notes or links, and drops suggestions that fill empty fields', async () => {
    let sent: Record<string, unknown> = {}
    const call: GameModelCall = async (input) => {
      sent = input as Record<string, unknown>
      return {
        reply: { message: 'Solid start.', questions: ['What does the crowd do?'], suggestions: [{ field: 'oneLiner', after: 'Invented' }, { field: 'title', after: 'Cup Stack' }] },
        inputTokens: 10,
        outputTokens: 5,
      }
    }
    const reply = await askAboutGame({ uid: 'm1', token: token('member') }, { game: { title: 'cup stack  ', notes: 'Jordan Smith idea', links: ['https://youtu.be/x'] } }, call, DOMAIN)
    expect(JSON.stringify(sent)).not.toContain('Jordan')
    expect(JSON.stringify(sent)).not.toContain('youtu')
    expect(reply.suggestions).toEqual([{ field: 'title', after: 'Cup Stack' }])
  })
})
