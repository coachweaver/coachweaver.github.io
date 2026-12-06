// Imports the Game Bank spreadsheet into Firestore: one games/{id} document per finished
// game, plus meta/gamesIndex, a small list the picker filters without loading every game.
// Run it again any time the spreadsheet changes. Games no longer marked done are removed.
//
// The spreadsheet comes from the private Game Bank repo and is never committed here.
// Put "Game Bank Download.xlsx" in the project folder, then:
//
// Emulators:      node scripts/importGames.ts
// Real project:   node scripts/importGames.ts --live
import ExcelJS from 'exceljs'
import { FieldValue } from 'firebase-admin/firestore'
import { rowToGame, toCard, type Game } from '../src/games/gameLogic.ts'
import { args, db } from './adminApp.ts'

const file = args[0] ?? 'Game Bank Download.xlsx'
const wb = new ExcelJS.Workbook()
try {
  await wb.xlsx.readFile(file)
} catch {
  console.error(`Couldn't open ${file}. Put the Game Bank spreadsheet in the project folder first.`)
  process.exit(1)
}
const ws = wb.getWorksheet('Games')
if (!ws) {
  console.error('The spreadsheet has no sheet named "Games".')
  process.exit(1)
}

const header = (ws.getRow(1).values as unknown[]).map((v) => String(v ?? '').trim())
const games: Game[] = []
let skipped = 0
ws.eachRow((row, i) => {
  if (i === 1) return
  const record: Record<string, unknown> = {}
  header.forEach((name, col) => name && (record[name] = row.getCell(col).value))
  const g = rowToGame(record)
  if (g) games.push(g)
  else if (record.status) skipped++
})

const ids = new Set(games.map((g) => g.id))
const old = await db.collection('games').listDocuments()
const stale = old.filter((d) => !ids.has(d.id))

let batch = db.batch()
let n = 0
const flush = async () => {
  await batch.commit()
  batch = db.batch()
  n = 0
}
for (const g of games) {
  const { id, ...data } = g
  batch.set(db.doc(`games/${id}`), data)
  if (++n === 400) await flush()
}
for (const d of stale) {
  batch.delete(d)
  if (++n === 400) await flush()
}
batch.set(db.doc('meta/gamesIndex'), { cards: games.map(toCard), count: games.length, importedAt: FieldValue.serverTimestamp() })
await flush()

console.log(`Imported ${games.length} games. Skipped ${skipped} rows not marked done. Removed ${stale.length} old games.`)
