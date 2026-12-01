import { getJson, clampText, log, daysAgoIso, sleep } from '../lib/util.mjs'
import { classify } from '../../shared/taxonomy.js'

export const key = 'github'
export const label = 'GitHub'
export const needsKey = false // works unauthenticated, but rate limits are tight

function headers(env) {
  const h = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }
  if (env.GITHUB_TOKEN) h.authorization = `Bearer ${env.GITHUB_TOKEN}`
  return h
}

function repoItem(r, { publishedAt, idSuffix = '', kindLabel = 'repo', titleOverride, descOverride } = {}) {
  const topics = r.topics || []
  const text = [r.full_name, r.description, topics.join(' ')].join(' ')
  return {
    id: `gh:${r.full_name}${idSuffix}`,
    title: titleOverride || r.name,
    subtitle: r.owner?.login || null,
    url: r.html_url,
    source: key,
    kind: kindLabel,
    // GitHub renders a social preview for every repo; 1200x600, crops acceptably.
    thumb: `https://opengraph.githubassets.com/${encodeURIComponent(r.pushed_at || r.updated_at || '1')}/${r.full_name}`,
    thumbKind: 'image',
    publishedAt,
    categories: classify(text, ['tools']),
    tags: topics.slice(0, 12),
    author: r.owner?.login || null,
    description: clampText(descOverride ?? r.description, 240),
    stats: { stars: r.stargazers_count || 0, forks: r.forks_count || 0 },
    baseModel: null,
    nsfw: false,
  }
}

export async function collect(cfg, env) {
  const items = []
  const since = daysAgoIso(cfg.days || 30).slice(0, 10)

  for (const topic of cfg.topics || []) {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(`topic:${topic} created:>${since}`)}&sort=stars&order=desc&per_page=${cfg.perQuery || 20}`
    try {
      const res = await getJson(url, { headers: headers(env) })
      for (const r of res.items || []) items.push(repoItem(r, { publishedAt: r.created_at }))
      log(key, `topic:${topic}: ${res.items?.length ?? 0}`)
    } catch (e) {
      log(key, `topic:${topic} failed: ${e.message}`)
      if (e.status === 403 || e.status === 429) {
        log(key, 'rate limited - set GITHUB_TOKEN to raise the limit from 60/hr to 5000/hr')
        return items
      }
    }
    await sleep(env.GITHUB_TOKEN ? 150 : 2200) // unauthenticated search allows ~10/min
  }

  // Releases of tools we actually use are the highest-signal GitHub events.
  for (const full of cfg.watchRepos || []) {
    try {
      const rels = await getJson(`https://api.github.com/repos/${full}/releases?per_page=3`, { headers: headers(env) })
      if (!rels?.length) continue
      const repo = await getJson(`https://api.github.com/repos/${full}`, { headers: headers(env) })
      for (const rel of rels) {
        if (rel.draft) continue
        const when = rel.published_at || rel.created_at
        if (!when || when < daysAgoIso(cfg.days || 30)) continue
        items.push(
          repoItem(repo, {
            publishedAt: when,
            idSuffix: `#rel-${rel.tag_name}`,
            kindLabel: 'release',
            titleOverride: `${repo.name} ${rel.tag_name}`,
            descOverride: clampText(rel.name && rel.name !== rel.tag_name ? `${rel.name} — ${rel.body}` : rel.body, 240),
          }),
        )
      }
    } catch (e) {
      log(key, `releases ${full} failed: ${e.message}`)
    }
    await sleep(env.GITHUB_TOKEN ? 120 : 900)
  }

  return items
}
