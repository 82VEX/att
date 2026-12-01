// ATT collector.
//
//   node scripts/collect.mjs                 # every enabled source
//   node scripts/collect.mjs --only=huggingface,github
//   node scripts/collect.mjs --fresh         # ignore the existing archive
//
// Each source runs independently: one failing API never takes down the run, it
// just contributes nothing this time. Results are merged into data/items.json,
// which doubles as the archive between runs.

import fs from 'node:fs'
import path from 'node:path'
import { ROOT, log, readJsonIfExists, writeJson, daysAgoIso } from './lib/util.mjs'
import { sealJson, openJson } from './lib/crypto.mjs'

const COLLECTORS = [
  'huggingface',
  'github',
  'civitai',
  'reddit',
  'comfy',
  'replicate',
  'fal',
  'arxiv',
  'youtube',
  'rss',
]

// ── args & env ────────────────────────────────────────────────────────────────
const args = process.argv.slice(2)
const only = (args.find((a) => a.startsWith('--only='))?.slice('--only='.length) || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const fresh = args.includes('--fresh')

loadDotEnv()
const env = process.env
const config = readJsonIfExists('scripts/sources.config.json')
if (!config) throw new Error('scripts/sources.config.json is missing')

function loadDotEnv() {
  const file = path.join(ROOT, '.env')
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i)
    if (!m) continue
    const value = m[2].replace(/^["']|["']$/g, '')
    if (value && !process.env[m[1]]) process.env[m[1]] = value
  }
}

// ── load the previous archive ─────────────────────────────────────────────────
function loadArchive() {
  if (fresh) return []
  const plain = readJsonIfExists('data/items.json')
  if (plain?.items) return plain.items
  const sealed = readJsonIfExists('data/items.enc.json')
  if (sealed && env.ATT_PASSPHRASE) {
    try {
      return openJson(sealed, env.ATT_PASSPHRASE).items || []
    } catch (e) {
      log('archive', `could not open the encrypted archive (${e.message}) - starting over`)
    }
  }
  return []
}

// ── normalize whatever a collector handed back ────────────────────────────────
const nowIso = new Date().toISOString()

function normalize(raw) {
  if (!raw?.id || !raw?.url || !raw?.title) return null
  let published = raw.publishedAt ? new Date(raw.publishedAt) : null
  if (!published || Number.isNaN(published.getTime())) published = null
  // Clamp future dates - a few feeds publish with a skewed clock.
  if (published && published.getTime() > Date.now() + 86400000) published = null

  return {
    id: String(raw.id),
    title: String(raw.title).trim().slice(0, 180),
    subtitle: raw.subtitle ? String(raw.subtitle).slice(0, 80) : null,
    url: String(raw.url),
    source: String(raw.source),
    kind: raw.kind || 'model',
    thumb: raw.thumb || null,
    thumbKind: raw.thumbKind === 'video' ? 'video' : 'image',
    video: raw.video || null,
    publishedAt: (published || new Date(nowIso)).toISOString(),
    datedFallback: !published,
    categories: Array.isArray(raw.categories) && raw.categories.length ? raw.categories : ['uncategorized'],
    tags: (raw.tags || []).map(String).slice(0, 12),
    author: raw.author ? String(raw.author).slice(0, 60) : null,
    description: raw.description ? String(raw.description).slice(0, 300) : '',
    stats: raw.stats || {},
    baseModel: raw.baseModel ? String(raw.baseModel).slice(0, 48) : null,
    nsfw: Boolean(raw.nsfw),
    firstSeen: nowIso,
  }
}

// ── run ───────────────────────────────────────────────────────────────────────
const archive = loadArchive()
log('archive', `${archive.length} items carried over`)

const fetched = []
const report = []

for (const name of COLLECTORS) {
  const cfg = config[name] || {}
  if (only.length ? !only.includes(name) : cfg.enabled === false) {
    report.push({ source: name, status: 'skipped', count: 0 })
    continue
  }

  let mod
  try {
    mod = await import(`./collectors/${name}.mjs`)
  } catch {
    report.push({ source: name, status: 'not implemented', count: 0 })
    continue
  }

  const started = Date.now()
  try {
    const items = (await mod.collect(cfg, env)) || []
    const clean = items.map(normalize).filter(Boolean)
    fetched.push(...clean)
    report.push({ source: name, status: 'ok', count: clean.length, ms: Date.now() - started })
    log(name, `collected ${clean.length} items in ${((Date.now() - started) / 1000).toFixed(1)}s`)
  } catch (e) {
    report.push({ source: name, status: `failed: ${e.message}`, count: 0 })
    log(name, `FAILED: ${e.message}`)
  }
}

// Hand-curated entries (data/manual.json) always come along.
const manual = (readJsonIfExists('data/manual.json') || [])
  .map((m, i) => normalize({ ...m, id: m.id || `manual:${i}:${m.url}`, source: m.source || 'manual' }))
  .filter(Boolean)
if (manual.length) log('manual', `${manual.length} hand-added items`)

// ── merge: newly fetched data wins on stats, the archive keeps firstSeen ──────
const byId = new Map()
for (const item of archive) byId.set(item.id, item)
for (const item of [...fetched, ...manual]) {
  const prev = byId.get(item.id)
  byId.set(item.id, prev ? { ...item, firstSeen: prev.firstSeen, publishedAt: prev.publishedAt } : item)
}

let items = [...byId.values()]

// ── prune ─────────────────────────────────────────────────────────────────────
const cutoff = daysAgoIso(config.retentionDays || 180)
const beforePrune = items.length
items = items.filter((i) => i.publishedAt >= cutoff)

if (config.dropThumblessResearch) {
  items = items.filter((i) => i.thumb || !(i.categories.length === 1 && i.categories[0] === 'research'))
}

items.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1))

const payload = {
  generatedAt: nowIso,
  retentionDays: config.retentionDays || 180,
  count: items.length,
  sources: report,
  items,
}

if (env.ATT_PASSPHRASE) {
  const out = writeJson('data/items.enc.json', sealJson(payload, env.ATT_PASSPHRASE))
  fs.rmSync(path.join(ROOT, 'data', 'items.json'), { force: true })
  log('write', `encrypted -> ${path.relative(ROOT, out)}`)
} else {
  const out = writeJson('data/items.json', payload)
  fs.rmSync(path.join(ROOT, 'data', 'items.enc.json'), { force: true })
  log('write', `${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`)
}

log('done', `${items.length} items kept (${beforePrune - items.length} pruned)`)
console.table(report)
