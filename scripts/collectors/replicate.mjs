import { getJson, clampText, log, sleep } from '../lib/util.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'replicate'
export const label = 'Replicate'
export const needsKey = true

const COLLECTION_CATEGORY = {
  'text-to-video': 'video-gen',
  'text-to-image': 'image-gen',
  'image-editing': 'image-edit',
  'audio-generation': 'music',
  'super-resolution': 'upscale',
  'text-to-3d': 'gen-3d',
}

function toItem(m, seed) {
  const full = `${m.owner}/${m.name}`
  return {
    id: `replicate:${full}`,
    title: m.name,
    subtitle: m.owner,
    url: m.url || `https://replicate.com/${full}`,
    source: key,
    kind: 'model',
    thumb: m.cover_image_url || null,
    thumbKind: /\.(mp4|webm)(\?|$)/i.test(m.cover_image_url || '') ? 'video' : 'image',
    publishedAt: m.latest_version?.created_at || null,
    categories: classify([full, m.description].filter(Boolean).join(' '), seed),
    tags: [],
    author: m.owner,
    description: clampText(m.description, 240),
    stats: { downloads: m.run_count || 0 },
    baseModel: null,
    nsfw: false,
  }
}

export async function collect(cfg, env) {
  if (!env.REPLICATE_API_TOKEN) {
    log(key, 'no REPLICATE_API_TOKEN set - skipping')
    return []
  }
  const headers = { authorization: `Bearer ${env.REPLICATE_API_TOKEN}` }
  const items = []

  for (const slug of cfg.collections || []) {
    try {
      const res = await getJson(`https://api.replicate.com/v1/collections/${slug}`, { headers })
      const models = res.models || []
      const seed = COLLECTION_CATEGORY[slug] ? [COLLECTION_CATEGORY[slug]] : []
      for (const m of models.slice(0, cfg.limit || 60)) items.push(toItem(m, seed))
      log(key, `${slug}: ${models.length}`)
    } catch (e) {
      log(key, `${slug} failed: ${e.message}`)
    }
    await sleep(300)
  }
  return items
}
