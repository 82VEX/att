import { getJson, postForm, clampText, decodeEntities, log, sleep } from '../lib/util.mjs'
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

export async function collect(cfg, env) {
  const token = await getToken(env)
  const base = token ? 'https://oauth.reddit.com' : 'https://www.reddit.com'
  const headers = token ? { authorization: `Bearer ${token}` } : {}
  if (!token) log(key, 'no REDDIT_CLIENT_ID/SECRET set - trying the public endpoint')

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
