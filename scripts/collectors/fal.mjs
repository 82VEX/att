import { getJson, clampText, log } from '../lib/util.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'fal'
export const label = 'fal.ai'
export const needsKey = false

// fal.ai publishes no documented public model-listing API. These are the endpoints
// its own site uses; they are undocumented and may change or disappear, so this
// collector is strictly best-effort and never fails the run.
const ENDPOINTS = [
  'https://fal.ai/api/models?page=0&total=60',
  'https://fal.ai/api/models',
]

export async function collect(cfg) {
  for (const url of ENDPOINTS) {
    try {
      const res = await getJson(url, { retries: 0, timeout: 12000 })
      const models = res?.items || res?.models || res?.data || (Array.isArray(res) ? res : null)
      if (!models?.length) continue

      const items = []
      for (const m of models.slice(0, cfg.limit || 60)) {
        const id = m.id || m.endpointId || m.slug
        if (!id) continue
        const text = [id, m.title, m.shortDescription, m.description, (m.tags || []).join(' ')].filter(Boolean).join(' ')
        items.push({
          id: `fal:${id}`,
          title: m.title || id,
          subtitle: m.category || 'fal.ai',
          url: m.url || `https://fal.ai/models/${id}`,
          source: key,
          kind: 'model',
          thumb: m.thumbnailUrl || m.imageUrl || m.image || null,
          thumbKind: /\.(mp4|webm)(\?|$)/i.test(m.thumbnailUrl || '') ? 'video' : 'image',
          publishedAt: m.createdAt || m.publishedAt || null,
          categories: classify(text),
          tags: (m.tags || []).slice(0, 12),
          author: m.owner || 'fal.ai',
          description: clampText(m.shortDescription || m.description, 240),
          stats: {},
          baseModel: null,
          nsfw: false,
        })
      }
      log(key, `${items.length} models from ${url}`)
      return items
    } catch (e) {
      log(key, `${url} unavailable: ${e.message}`)
    }
  }
  log(key, 'no usable listing endpoint - skipping (fal.ai has no public model API)')
  return []
}
