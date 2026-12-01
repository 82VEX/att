// Copies the collected data into public/data/ so Vite serves it, both in dev and
// in the built site. Creates an empty file when nothing has been collected yet,
// which keeps the UI on a clean "no data" state instead of a fetch error.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, log } from './lib/util.mjs'

const outDir = path.join(ROOT, 'public', 'data')
fs.mkdirSync(outDir, { recursive: true })

const candidates = ['items.json', 'items.enc.json']
let copied = false

for (const name of candidates) {
  const src = path.join(ROOT, 'data', name)
  const dst = path.join(outDir, name)
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst)
    const kb = (fs.statSync(dst).size / 1024).toFixed(0)
    log('prepare', `${name} -> public/data/ (${kb} KB)`)
    copied = true
  } else if (fs.existsSync(dst)) {
    fs.rmSync(dst)
  }
}

if (!copied) {
  const empty = { generatedAt: new Date().toISOString(), count: 0, items: [] }
  fs.writeFileSync(path.join(outDir, 'items.json'), JSON.stringify(empty))
  log('prepare', 'no collected data yet - wrote an empty items.json placeholder')
}
