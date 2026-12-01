import { getJson, clampText, log } from '../lib/util.mjs'
import { classify, HF_PIPELINE_MAP } from '../../shared/taxonomy.js'

export const key = 'huggingface'
export const label = 'Hugging Face'
export const needsKey = false

const IMAGE_RE = /\.(png|jpe?g|webp|gif)$/i
const PREFERRED = /(sample|example|preview|teaser|demo|cover|thumb|banner|image|result|grid)/i

// HF has no thumbnail field, but most model repos ship a sample image. `full=true`
// returns the file list, so we can point at one without an extra request per model.
function pickThumb(model) {
  const files = (model.siblings || []).map((s) => s.rfilename).filter((f) => IMAGE_RE.test(f) && f.split('/').length <= 3)
  if (!files.length) return null
  const best = files.find((f) => PREFERRED.test(f)) || files[0]
  return `https://huggingface.co/${model.id}/resolve/main/${best.split('/').map(encodeURIComponent).join('/')}`
}

export async function collect(cfg) {
  const queries = []
  for (const p of cfg.pipelines || []) {
    queries.push({
      label: p,
      pipeline: p,
      url: `https://huggingface.co/api/models?pipeline_tag=${encodeURIComponent(p)}&sort=createdAt&direction=-1&limit=${cfg.perPipeline}&full=true`,
    })
  }
  for (const s of cfg.extraSearches || []) {
    queries.push({
      label: `search:${s}`,
      pipeline: null,
      url: `https://huggingface.co/api/models?search=${encodeURIComponent(s)}&sort=createdAt&direction=-1&limit=${cfg.perPipeline}&full=true`,
    })
  }

  const items = []
  for (const q of queries) {
    let models
    try {
      models = await getJson(q.url)
    } catch (e) {
      log(key, `${q.label} failed: ${e.message}`)
      continue
    }
    for (const m of models || []) {
      if (!m?.id) continue
      const tags = (m.tags || []).filter((t) => typeof t === 'string')
      const pipeline = m.pipeline_tag || q.pipeline
      const seed = HF_PIPELINE_MAP[pipeline] ? [HF_PIPELINE_MAP[pipeline]] : []
      const name = m.id.split('/').pop()
      items.push({
        id: `hf:${m.id}`,
        title: name,
        subtitle: m.id.includes('/') ? m.id.split('/')[0] : null,
        url: `https://huggingface.co/${m.id}`,
        source: key,
        kind: tags.some((t) => /^(lora|peft)$/i.test(t)) ? 'lora' : 'model',
        thumb: pickThumb(m),
        thumbKind: 'image',
        publishedAt: m.createdAt || m.lastModified || null,
        categories: classify([m.id, pipeline, tags.join(' ')].join(' '), seed),
        tags: tags.filter((t) => !t.includes(':')).slice(0, 12),
        author: m.author || (m.id.includes('/') ? m.id.split('/')[0] : null),
        description: clampText(pipeline ? `pipeline: ${pipeline}` : '', 200),
        stats: { likes: m.likes || 0, downloads: m.downloads || 0 },
        baseModel: tags.find((t) => t.startsWith('base_model:'))?.replace(/^base_model:(adapter:|finetune:|quantized:)?/, '') || null,
        nsfw: tags.includes('not-for-all-audiences'),
      })
    }
    log(key, `${q.label}: ${models?.length ?? 0}`)
  }
  return items
}
