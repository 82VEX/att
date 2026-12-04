import { getJson, getText, postForm, clampText, decodeEntities, log, sleep } from '../lib/util.mjs'
import { parseFeed, xmlTag } from '../lib/feed.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'reddit'
export const label = 'Reddit'
export const needsKey = true

// Reddit blocks unauthenticated requests from datacenter IPs, which is exactly where
// GitHub Actions runs. With app credentials we get a proper OAuth token and a sane
// rate limit; without them we still try the public endpoint, which usually works
// from a home IP.
async function getToken(env) {
  if (!env.REDDIT_CLIENT_ID || !env.REDDIT_CLIENT_SECRET) return null
  try {
    const basic = Buffer.from(`${env.REDDIT_CLIENT_ID}:${env.REDDIT_CLIENT_SECRET}`).toString('base64')
    const res = await postForm(
      'https://www.reddit.com/api/v1/access_token',
      { grant_type: 'client_credentials' },
      { headers: { authorization: `Basic ${basic}` } },
    )
    if (!res.access_token) throw new Error(res.error || 'no access_token in response')
    return res.access_token
  } catch (e) {
    log(key, `OAuth failed (${e.message}) - falling back to the public endpoint`)
    return null
  }
}

function pickMedia(p) {
  // Reddit-hosted video gives us a real clip we can hover-play.
  const video = p.secure_media?.reddit_video?.fallback_url || p.preview?.reddit_video_preview?.fallback_url
  const preview = p.preview?.images?.[0]
  const resolutions = preview?.resolutions || []
  const mid = resolutions[resolutions.length - 1] || preview?.source
  const thumb =
    (mid?.url && decodeEntities(mid.url)) ||
    (p.secure_media?.oembed?.thumbnail_url && decodeEntities(p.secure_media.oembed.thumbnail_url)) ||
    (/^https?:/.test(p.thumbnail || '') ? p.thumbnail : null)
  return { thumb: thumb || null, video: video ? decodeEntities(video) : null }
}

// Reddit serves the same Atom feed from several hostnames and rate-limits them
// independently, so we fall through the list. util.mjs remembers a host that
// failed, which makes every later attempt on it instant.
const RSS_HOSTS = ['www.reddit.com', 'old.reddit.com']

// Measured from a GitHub Actions runner on 2026-12-04: Reddit now answers the
// anonymous feed with a 302 to /login/?reason=lor2, and the HTML and JSON paths
// with "403 Blocked". Eight public relays (rsshub, r.jina.ai, allorigins and five
// Redlib instances) were all dead or bot-walled too. From a home connection the
// feed still works, which is why this path stays - it just cannot run on a
// datacenter IP without app credentials.
class LoginWall extends Error {}

async function fetchSubFeed(sub, limit) {
  let lastErr
  for (const host of RSS_HOSTS) {
    try {
      const xml = await getText(`https://${host}/r/${sub}/new/.rss?limit=${limit}`, {
        headers: { accept: 'application/atom+xml, application/xml, text/xml' },
      })
      // The login page is HTML served with a 200, so status alone cannot catch it.
      if (!/<(feed|rss)\b/i.test(xml)) throw new LoginWall('Reddit answered with a login page, not a feed')
      return xml
    } catch (e) {
      if (e instanceof LoginWall) throw e
      lastErr = e
    }
  }
  throw lastErr
}

// Public per-subreddit Atom feed. No app registration, no key - useful when Reddit
// refuses to issue app credentials ("Max clients have been reached"). IDs are derived
// from the `t3_xxxx` entry id so they match the official API's ids exactly and the
// two paths can never produce duplicate cards.
async function collectViaRss(cfg) {
  const items = []
  for (const sub of cfg.subs || []) {
    try {
      const xml = await fetchSubFeed(sub, cfg.limit || 40)
      const entries = parseFeed(xml)
      for (const e of entries) {
        const raw = xmlTag(e.raw, 'id')
        const id = raw.replace(/^t3_/, '').trim()
        if (!id || !e.link) continue
        const thumb = e.thumb || firstImage(e.raw)
        items.push({
          id: `reddit:${id}`,
          title: e.title,
          subtitle: `r/${sub}`,
          url: e.link,
          source: key,
          kind: 'post',
          thumb,
          thumbKind: 'image',
          video: null,
          publishedAt: e.published,
          categories: classify(`${e.title} ${e.description}`),
          tags: [],
          author: e.author ? e.author.replace(/^\/?u\//, 'u/') : null,
          description: clampText(e.description, 240),
          // The feed carries no score or comment count.
          stats: {},
          baseModel: null,
          // Reddit marks NSFW posts in the title prefix on the feed, not as a field.
          nsfw: /\bnsfw\b/i.test(e.title) || /over18/i.test(e.raw),
        })
      }
      log(key, `r/${sub} (RSS): ${entries.length}`)
    } catch (e) {
      if (e instanceof LoginWall) {
        log(key, `${e.message} - anonymous access is not available from this network`)
        break
      }
      log(key, `r/${sub} (RSS) failed: ${e.message}`)
    }
    await sleep(1200)
  }
  return items
}

function firstImage(xml) {
  const m = String(xml).match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)
  if (!m) return null
  const url = decodeEntities(m[1])
  // Reddit's feed HTML links the comment-icon sprite too; skip non-content images.
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) && !/award|icon|sprite/i.test(url) ? url : null
}

export async function collect(cfg, env) {
  const token = await getToken(env)
  if (!token) {
    log(key, 'no REDDIT_CLIENT_ID/SECRET - falling back to the public RSS feeds')
    const viaRss = await collectViaRss(cfg)
    if (viaRss.length) return viaRss
    log(key, 'RSS returned nothing either - trying the public JSON endpoint')
  }

  const base = token ? 'https://oauth.reddit.com' : 'https://www.reddit.com'
  const headers = token ? { authorization: `Bearer ${token}` } : {}

  const items = []
  for (const sub of cfg.subs || []) {
    try {
      const res = await getJson(`${base}/r/${sub}/new.json?limit=${cfg.limit || 40}&raw_json=1`, { headers })
      const posts = (res.data?.children || []).map((c) => c.data).filter(Boolean)
      for (const p of posts) {
        if (p.stickied) continue
        const { thumb, video } = pickMedia(p)
        items.push({
          id: `reddit:${p.id}`,
          title: p.title,
          subtitle: `r/${p.subreddit}`,
          url: `https://www.reddit.com${p.permalink}`,
          source: key,
          kind: 'post',
          thumb: video || thumb,
          thumbKind: video ? 'video' : 'image',
          video,
          publishedAt: p.created_utc ? new Date(p.created_utc * 1000).toISOString() : null,
          categories: classify([p.title, p.link_flair_text, p.selftext?.slice(0, 400)].filter(Boolean).join(' ')),
          tags: [p.link_flair_text].filter(Boolean),
          author: p.author ? `u/${p.author}` : null,
          description: clampText(p.selftext, 240),
          stats: { score: p.score || 0, comments: p.num_comments || 0 },
          baseModel: null,
          nsfw: Boolean(p.over_18),
        })
      }
      log(key, `r/${sub}: ${posts.length}`)
    } catch (e) {
      log(key, `r/${sub} failed: ${e.message}`)
    }
    await sleep(token ? 300 : 1500)
  }
  return items
}
