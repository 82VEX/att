import { getJson, clampText, log } from '../lib/util.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'civitai'
export const label = 'Civitai'
export const needsKey = false // public without a key today, but a key raises the limits

const TYPE_KIND = { LORA: 'lora', LoCon: 'lora', Checkpoint: 'model', Controlnet: 'model', Workflows: 'workflow' }

export async function collect(cfg, env) {
  const items = []
  const headers = env.CIVITAI_API_KEY ? { authorization: `Bearer ${env.CIVITAI_API_KEY}` } : {}

  for (const type of cfg.types || []) {
    let cursor = null
    for (let page = 0; page < (cfg.pages || 1); page++) {
      const params = new URLSearchParams({
        limit: String(cfg.limit || 100),
        sort: 'Newest',
        types: type,
        nsfw: String(Boolean(cfg.nsfw)),
      })
      if (cursor) params.set('cursor', cursor)
      try {
        const res = await getJson(`https://civitai.com/api/v1/models?${params}`, { headers })
        for (const m of res.items || []) {
          const v = (m.modelVersions || [])[0]
          const img = (v?.images || []).find((i) => i?.url)
          const tags = (m.tags || []).map((t) => (typeof t === 'string' ? t : t?.name)).filter(Boolean)
          items.push({
            id: `civitai:${m.id}`,
            title: m.name,
            subtitle: v?.baseModel || m.type,
            url: `https://civitai.com/models/${m.id}${v?.id ? `?modelVersionId=${v.id}` : ''}`,
            source: key,
            kind: TYPE_KIND[m.type] || 'model',
            thumb: img?.url || null,
            thumbKind: img?.type === 'video' ? 'video' : 'image',
            publishedAt: v?.createdAt || v?.publishedAt || null,
            categories: classify([m.name, m.type, tags.join(' '), m.description].join(' '), [
              m.type === 'LORA' || m.type === 'LoCon' ? 'lora-style' : null,
              m.type === 'Controlnet' ? 'control' : null,
              m.type === 'Workflows' ? 'tools' : null,
            ].filter(Boolean)),
            tags: tags.slice(0, 12),
            author: m.creator?.username || null,
            description: clampText(m.description?.replace(/<[^>]*>/g, ' '), 240),
            stats: { downloads: m.stats?.downloadCount || 0, likes: m.stats?.thumbsUpCount || 0 },
            baseModel: v?.baseModel || null,
            nsfw: Boolean(m.nsfw) || (m.nsfwLevel ?? 0) > 1,
          })
        }
        log(key, `${type} page ${page + 1}: ${res.items?.length ?? 0}`)
        cursor = res.metadata?.nextCursor
        if (!cursor) break
      } catch (e) {
        log(key, `${type} failed: ${e.message}`)
        break
      }
    }
  }
  return items
}
