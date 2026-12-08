// Replaces the Game Bank with the games in games.json (68 short game cards). Each game goes to
// games/{id}, its source (year, Google Doc, edit note) to gameSources/{id} for sponsors only, and
// every card to meta/gamesIndex, which the Library, the picker and Speed Dating read in one go.
// Games not in the file are removed. The file itself is never committed: its source links are private.
//
// Emulators:      node scripts/importGames.ts ~/Downloads/games.json
// Real project:   node scripts/importGames.ts ~/Downloads/games.json --live
import { readFileSync } from 'node:fs'
import { FieldValue } from 'firebase-admin/firestore'
import { parseGame } from '../src/games/gameLogic.ts'
import { args, db } from './adminApp.ts'

const file = args[0] ?? 'games.json'
let raw: unknown
try {
  raw = JSON.parse(readFileSync(file, 'utf8'))
} catch {
  console.error(`Couldn't read ${file}. Pass the path to games.json.`)
  process.exit(1)
}
if (!Array.isArray(raw)) {
  console.error('games.json should be a list of games.')
  process.exit(1)
}
const parsed = raw.map(parseGame)
const bad = parsed.filter((p) => !p).length
// Holiday games are left out of the bank (owner, Dec 7, 2026).
const seasonal = parsed.filter((p) => p !== null && p.game.seasonal).length
const games = parsed.filter((p) => p !== null && !p.game.seasonal)
if (new Set(games.map((p) => p.game.id)).size !== games.length) {
  console.error('Two games share an id. Fix games.json first.')
  process.exit(1)
}

const ids = new Set(games.map((p) => p.game.id))
const stale = [...(await db.collection('games').listDocuments()), ...(await db.collection('gameSources').listDocuments())].filter((d) => !ids.has(d.id))

let batch = db.batch()
let n = 0
const flush = async () => {
  await batch.commit()
  batch = db.batch()
  n = 0
}
for (const { game, source } of games) {
  const { id, ...data } = game
  batch.set(db.doc(`games/${id}`), data)
  batch.set(db.doc(`gameSources/${id}`), source)
  if ((n += 2) >= 400) await flush()
}
for (const d of stale) {
  batch.delete(d)
  if (++n >= 400) await flush()
}
batch.set(db.doc('meta/gamesIndex'), { games: games.map((p) => p.game), count: games.length, importedAt: FieldValue.serverTimestamp() })
await flush()

console.log(`Imported ${games.length} games. Left out ${seasonal} holiday games. Skipped ${bad} entries without an id or title. Removed ${stale.length} old documents.`)
