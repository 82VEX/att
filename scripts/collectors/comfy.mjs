import { getJson, clampText, log } from '../lib/util.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'comfy'
export const label = 'ComfyUI'
export const needsKey = false

// The registry's response shape has moved around between releases, so read every
// field through a list of candidate paths rather than assuming one layout.
function pick(obj, paths) {
  for (const path of paths) {
    let cur = obj
    for (const part of path.split('.')) {
      cur = cur?.[part]
      if (cur === undefined || cur === null) break
    }
    if (cur !== undefined && cur !== null && cur !== '') return cur
  }
  return null
}

export async function collect(cfg) {
  const items = []
  for (let page = 1; page <= (cfg.pages || 1); page++) {
    let res
    try {
      res = await getJson(`https://api.comfy.org/nodes?page=${page}&limit=${cfg.limit || 60}`)
    } catch (e) {
      log(key, `page ${page} failed: ${e.message}`)
      break
    }

    const nodes = res?.nodes || res?.data || (Array.isArray(res) ? res : [])
    if (!nodes.length) {
      if (page === 1) log(key, `no nodes in the response (keys: ${Object.keys(res || {}).join(', ') || 'none'})`)
      break
    }

    for (const n of nodes) {
      const id = pick(n, ['id', 'name'])
      if (!id) continue
      const repo = pick(n, ['repository', 'repository_url', 'latest_version.repository'])
      const published = pick(n, ['latest_version.createdAt', 'latest_version.created_at', 'createdAt', 'created_at'])
      const description = String(pick(n, ['description', 'latest_version.description']) || '')
      items.push({
        id: `comfy:${id}`,
        title: pick(n, ['name', 'id']),
        subtitle: pick(n, ['latest_version.version']) ? `v${pick(n, ['latest_version.version'])}` : 'ComfyUI 노드',
        url: `https://registry.comfy.org/nodes/${encodeURIComponent(id)}`,
        source: key,
        kind: 'node',
        thumb: pick(n, ['icon', 'latest_version.icon', 'banner']),
        thumbKind: 'image',
        publishedAt: published,
        // A registry entry is a tool by definition; keywords add what it does.
        categories: classify([id, pick(n, ['name']), description, repo].filter(Boolean).join(' '), ['tools']),
        tags: (pick(n, ['tags', 'category']) || []).slice?.(0, 12) || [],
        author: pick(n, ['publisher.name', 'publisher.id', 'author']),
        description: clampText(description, 240),
        stats: { downloads: pick(n, ['downloads', 'latest_version.downloads']) || 0 },
        baseModel: null,
        nsfw: false,
      })
    }
    log(key, `page ${page}: ${nodes.length}`)
    if (nodes.length < (cfg.limit || 60)) break
  }
  return items
}
