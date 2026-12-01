import { getText, clampText, log, sleep } from '../lib/util.mjs'
import { parseFeed } from '../lib/feed.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'arxiv'
export const label = 'arXiv'
export const needsKey = false

// Off by default in sources.config.json - papers are not directly usable, which is
// not what this dashboard is for. Flip `arxiv.enabled` to true to include them.
export async function collect(cfg) {
  const items = []
  for (const query of cfg.queries || []) {
    const url =
      'https://export.arxiv.org/api/query?' +
      new URLSearchParams({
        search_query: query,
        sortBy: 'submittedDate',
        sortOrder: 'descending',
        start: '0',
        max_results: String(cfg.perQuery || 20),
      })
    try {
      const entries = parseFeed(await getText(url))
      for (const e of entries) {
        const absId = e.link.match(/abs\/([\d.v]+)/)?.[1]
        if (!absId) continue
        items.push({
          id: `arxiv:${absId}`,
          title: e.title,
          subtitle: 'arXiv',
          url: `https://arxiv.org/abs/${absId}`,
          source: key,
          kind: 'paper',
          thumb: null,
          thumbKind: 'image',
          publishedAt: e.published,
          categories: classify(`${e.title} ${e.description}`, ['research']),
          tags: [],
          author: e.author || null,
          description: clampText(e.description, 240),
          stats: {},
          baseModel: null,
          nsfw: false,
        })
      }
      log(key, `${query}: ${entries.length}`)
    } catch (e) {
      log(key, `${query} failed: ${e.message}`)
    }
    await sleep(3000) // arXiv asks for a 3 second gap between queries
  }
  return items
}
