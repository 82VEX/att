/**
 * Reddit 진단용. 어떤 주소 형식 + 어떤 User-Agent 조합이 GitHub Actions 의
 * 데이터센터 IP 에서 실제로 통하는지 한 번에 확인한다.
 * 폐쇄망 PC 에서는 reddit.com 자체가 막혀 있어 여기서는 시험할 수 없다.
 *
 *   (GitHub Actions 의 "Reddit probe" 워크플로에서 실행)
 */
const SUB = 'comfyui'

const URLS = [
  `https://www.reddit.com/r/${SUB}/new/.rss?limit=10`,
  `https://www.reddit.com/r/${SUB}/.rss`,
  `https://www.reddit.com/r/${SUB}/new.rss?limit=10`,
  `https://www.reddit.com/r/${SUB}.rss`,
  `https://old.reddit.com/r/${SUB}/.rss`,
  `https://old.reddit.com/r/${SUB}/new/.rss?limit=10`,
  `https://reddit.com/r/${SUB}/.rss`,
  `https://www.reddit.com/r/${SUB}/new.json?limit=10`,
]

const AGENTS = {
  current: 'ATT/0.1 (AI Trend Tracker; personal dashboard)',
  browser:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  redditStyle: 'web:att-dashboard:v0.1 (personal use)',
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const [agentName, ua] of Object.entries(AGENTS)) {
  console.log(`\n===== User-Agent: ${agentName} =====`)
  for (const url of URLS) {
    let line = `${url.replace('https://', '').padEnd(52)} `
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': ua, accept: '*/*' },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      })
      const body = await res.text()
      const entries = (body.match(/<entry\b/g) || []).length
      const posts = (body.match(/"name"\s*:\s*"t3_/g) || []).length
      line += `${res.status} ${String(res.headers.get('content-type') || '').split(';')[0].padEnd(24)}`
      line += ` entries=${entries} posts=${posts} bytes=${body.length}`
      if (!res.ok) line += ` | ${body.replace(/\s+/g, ' ').slice(0, 70)}`
    } catch (e) {
      line += `ERR ${e.cause?.code || e.name}`
    }
    console.log(line)
    await sleep(2500)
  }
}
