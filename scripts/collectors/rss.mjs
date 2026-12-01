import { getText, clampText, log, sleep } from '../lib/util.mjs'
import { parseFeed } from '../lib/feed.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'rss'
export const label = 'RSS'
export const needsKey = false

// Generic feed reader. Each configured feed declares which source bucket it belongs
// to, so a Facebook-to-RSS bridge shows up under the Facebook filter chip.
export async function collect(cfg) {
  const items = []
  for (const feed of cfg.feeds || []) {
    if (!feed?.url) continue
    try {
      const xml = await getText(feed.url)
      // Some feeds (the Hugging Face blog, for one) serve their entire archive.
      // Sort newest-first ourselves - feed order is a convention, not a guarantee -
      // then keep one slice; the retention window would drop the rest anyway.
      const entries = parseFeed(xml)
        .sort((a, b) => (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0))
        .slice(0, feed.maxItems || cfg.maxItemsPerFeed || 40)
      for (const e of entries) {
        if (!e.link || !e.title) continue
        items.push({
          id: `${feed.source || key}:${e.link}`,
          title: e.title,
          subtitle: feed.name || null,
          url: e.link,
          source: feed.source || key,
          kind: 'post',
          thumb: e.thumb || null,
          thumbKind: 'image',
          publishedAt: e.published,
          categories: classify(`${e.title} ${e.description}`),
          tags: [],
          author: e.author || feed.name || null,
          description: clampText(e.description, 240),
          stats: {},
          baseModel: null,
          nsfw: Boolean(feed.nsfw),
        })
      }
      log(key, `${feed.name || feed.url}: ${entries.length}`)
    } catch (e) {
      log(key, `${feed.name || feed.url} failed: ${e.message}`)
    }
    await sleep(400)
  }
  return items
}
