import { getText, clampText, log, sleep } from '../lib/util.mjs'
import { parseFeed, xmlTag } from '../lib/feed.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'youtube'
export const label = 'YouTube'
export const needsKey = false // channel feeds are public RSS, no API key involved

// The feed only accepts a UC... channel id, but a channel id is not something you
// can read off a YouTube page - the address bar shows the @handle. So accept either
// and look the id up from the channel page when we were given a handle.
async function resolveChannelId(ch) {
  const given = String(ch.id || ch.handle || '').trim()
  if (/^UC[\w-]{20,}$/.test(given)) return given

  const handle = given.startsWith('@') ? given : `@${given}`
  const html = await getText(`https://www.youtube.com/${encodeURIComponent(handle)}`)
  const id =
    html.match(/"(?:externalId|channelId)"\s*:\s*"(UC[\w-]{20,})"/)?.[1] ||
    html.match(/youtube\.com\/channel\/(UC[\w-]{20,})/)?.[1]
  if (!id) throw new Error(`could not find a channel id for ${handle}`)
  log(key, `${handle} -> ${id}`)
  return id
}

export async function collect(cfg) {
  const items = []
  for (const ch of cfg.channels || []) {
    if (!ch?.id && !ch?.handle) continue
    try {
      const channelId = await resolveChannelId(ch)
      const xml = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`)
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
      log(key, `${ch.name || ch.handle || ch.id} failed: ${e.message}`)
    }
    await sleep(400)
  }
  return items
}
