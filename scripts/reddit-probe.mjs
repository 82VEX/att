/**
 * Reddit 진단용 3차. 2차에서 reddit.com 의 비로그인 RSS 가 데이터센터 IP 에서
 * 로그인 페이지로 돌려보내진다는 것이 확인됐다. 키 없이 쓸 수 있는 중계
 * 서비스(RSS 브리지, Redlib 계열 프론트엔드)가 남아 있는지 확인한다.
 * 폐쇄망 PC 에서는 전부 막혀 있어 여기서는 시험할 수 없다.
 *
 *   (GitHub Actions 의 "Reddit probe" 워크플로에서 실행)
 */
const SUB = 'comfyui'
const UA = 'ATT/0.1 (AI Trend Tracker; personal dashboard)'

const TARGETS = [
  ['rsshub', `https://rsshub.app/reddit/subreddit/${SUB}`],
  ['jina', `https://r.jina.ai/https://www.reddit.com/r/${SUB}/new/.rss`],
  ['allorigins', `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://www.reddit.com/r/${SUB}/new/.rss`)}`],
  ['redlib-catsarch', `https://redlib.catsarch.com/r/${SUB}/new.rss`],
  ['safereddit', `https://safereddit.com/r/${SUB}/new.rss`],
  ['redlib-perennial', `https://redlib.perennialte.ch/r/${SUB}/new.rss`],
  ['redlib-privacydev', `https://libreddit.privacydev.net/r/${SUB}/new.rss`],
  ['redlib-freedit', `https://redlib.freedit.eu/r/${SUB}/new.rss`],
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const [name, url] of TARGETS) {
  let line = `${name.padEnd(20)}`
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
    })
    const body = await res.text()
    const entries = (body.match(/<entry\b/g) || []).length
    const rssItems = (body.match(/<item\b/g) || []).length
    line += ` ${res.status} ${String(res.headers.get('content-type') || '').split(';')[0].padEnd(22)}`
    line += ` entry=${String(entries).padEnd(3)} item=${String(rssItems).padEnd(3)} bytes=${String(body.length).padEnd(8)}`
    const title = (body.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || '').trim()
    line += ` title="${title.slice(0, 50)}"`
    if (entries + rssItems > 0) {
      const link = body.match(/reddit\.com\/r\/[^\s"'<]+\/comments\/[a-z0-9]+/i)?.[0]
      line += ` link=${link || '(no reddit permalink!)'}`
    }
  } catch (e) {
    line += ` ERR ${e.cause?.code || e.name}`
  }
  console.log(line)
  await sleep(2000)
}
