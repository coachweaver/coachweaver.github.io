import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { SPORTS_SOURCE, buildSchedule } from '../../shared/sports.js'

async function get(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  const text = await res.text()
  if (text.length > 2_000_000) throw new Error(`${url} is too large`)
  return text
}

// Reads the athletics repo and saves the schedule to sports/schedule. If anything goes
// wrong the last good schedule stays, and the error is noted on the same document.
export async function syncSports(): Promise<{ ok: boolean; count?: number; error?: string }> {
  const ref = getFirestore().doc('sports/schedule')
  try {
    const [index, daily] = await Promise.all([get(SPORTS_SOURCE.index), get(SPORTS_SOURCE.daily)])
    const { games, generated } = buildSchedule(index, daily)
    await ref.set({ games, generated, count: games.length, syncedAt: FieldValue.serverTimestamp(), lastError: null })
    return { ok: true, count: games.length }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    await ref.set({ lastError: error, lastFailedAt: FieldValue.serverTimestamp() }, { merge: true })
    console.error('Sports sync failed', error)
    return { ok: false, error }
  }
}
