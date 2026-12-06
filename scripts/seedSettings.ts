// Writes the starting settings/app document. It never overwrites settings that already exist,
// so a Sponsor's edits are safe. Add --reset to replace them on the emulators only.
//
// Emulators:      node scripts/seedSettings.ts
// Real project:   node scripts/seedSettings.ts --live
import { DEFAULT_SETTINGS } from '../src/lib/settingsDefaults.ts'
import { db, live } from './adminApp.ts'

const ref = db.doc('settings/app')
const reset = process.argv.includes('--reset')
if (reset && live) {
  console.error('--reset only works on the emulators.')
  process.exit(1)
}

if ((await ref.get()).exists && !reset) {
  console.log('settings/app already exists. Nothing changed.')
} else {
  await ref.set(DEFAULT_SETTINGS)
  console.log('settings/app written with the defaults.')
}
