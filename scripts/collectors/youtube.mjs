import { getText, clampText, log, sleep } from '../lib/util.mjs'
import { parseFeed, xmlTag } from '../lib/feed.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'youtube'
export const label = 'YouTube'
export const needsKey = false // channel feeds are public RSS, no API key involved

export async function collect(cfg) {
  const items = []
  for (const ch of cfg.channels || []) {
    if (!ch?.id) continue
    try {
      const xml = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(ch.id)}`)
      const channelName = xmlTag(xml, 'title') || ch.name || ch.id
      const entries = parseFeed(xml)
      for (const e of entries) {
        const vid = e.link.match(/[?&]v=([\w-]{6,})/)?.[1] || xmlTag(e.raw, 'yt:videoId')
        if (!vid) continue
        items.push({
          id: `yt:${vid}`,
          title: e.title,
          subtitle: channelName,
          url: `https://www.youtube.com/watch?v=${vid}`,
          source: key,
          kind: 'video',
          thumb: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          thumbKind: 'image',
          publishedAt: e.published,
          categories: classify(`${e.title} ${e.description}`),
          tags: [],
          author: channelName,
          description: clampText(e.description, 240),
          stats: {},
          baseModel: null,
          nsfw: false,
        })
      }
      log(key, `${channelName}: ${entries.length}`)
    } catch (e) {
      log(key, `${ch.name || ch.id} failed: ${e.message}`)
    }
    await sleep(400)
  }
  return items
}
