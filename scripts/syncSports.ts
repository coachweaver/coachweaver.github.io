// Runs the same sync as the sportsSync function, once, right now.
// Emulators:      node scripts/syncSports.ts
// Real project:   node scripts/syncSports.ts --live
import { FieldValue } from 'firebase-admin/firestore'
import { SPORTS_SOURCE, buildSchedule } from '../shared/sports.ts'
import { db } from './adminApp.ts'

const text = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return res.text()
}
const { games, generated } = buildSchedule(await text(SPORTS_SOURCE.index), await text(SPORTS_SOURCE.daily))
await db.doc('sports/schedule').set({ games, generated, count: games.length, syncedAt: FieldValue.serverTimestamp(), lastError: null })
console.log(`Saved ${games.length} games (data from ${generated}).`)
