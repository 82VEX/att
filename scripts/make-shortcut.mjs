// Puts an "ATT" shortcut on the Windows desktop that opens the live site,
// using the header mark (public/att.ico) as its icon.
// Run with: npm run shortcut
import { writeFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

const SITE_URL = 'https://82vex.github.io/att/'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ICON = join(ROOT, 'public', 'att.ico')

if (!existsSync(ICON)) {
  console.error('public/att.ico is missing - run "npm run icon" first.')
  process.exit(1)
}

// OneDrive-backed desktops live elsewhere, so check that first.
const candidates = [
  process.env.OneDrive && join(process.env.OneDrive, 'Desktop'),
  join(homedir(), 'Desktop'),
].filter(Boolean)

const desktop = candidates.find((d) => existsSync(d))
if (!desktop) {
  console.error('Could not find the Desktop folder.')
  process.exit(1)
}

const target = join(desktop, 'ATT.url')
const body =
  ['[InternetShortcut]', `URL=${SITE_URL}`, `IconFile=${ICON}`, 'IconIndex=0']
    .join('\r\n') + '\r\n'

writeFileSync(target, body, 'latin1')
console.log(`wrote ${target}`)
console.log(`  -> ${SITE_URL}`)
console.log(`  icon: ${ICON}`)
