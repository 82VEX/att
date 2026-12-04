/**
 * Reddit 진단용 2차. 1차에서 old.reddit.com 만 200 을 주지만 본문이 RSS 가 아닌
 * HTML 이었다. 리다이렉트인지, 진짜 글 목록인지, 차단 페이지인지 가린다.
 * 폐쇄망 PC 에서는 reddit.com 이 막혀 있어 여기서는 시험할 수 없다.
 *
 *   (GitHub Actions 의 "Reddit probe" 워크플로에서 실행)
 */
const SUB = 'comfyui'
const UA = 'ATT/0.1 (AI Trend Tracker; personal dashboard)'

const TARGETS = [
  `https://old.reddit.com/r/${SUB}/.rss`,
  `https://old.reddit.com/r/${SUB}/new/.rss?limit=10`,
  `https://old.reddit.com/r/${SUB}/new/`,
  `https://old.reddit.com/r/${SUB}/new/.json?limit=10`,
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const url of TARGETS) {
  console.log(`\n----- ${url}`)
  try {
    // redirect:manual first, so a hop shows up instead of being hidden.
    const head = await fetch(url, {
      headers: { 'user-agent': UA, accept: '*/*' },
      redirect: 'manual',
      signal: AbortSignal.timeout(20000),
    })
    console.log(`  manual   : ${head.status} -> ${head.headers.get('location') || '(no redirect)'}`)

    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    })
    const body = await res.text()
    console.log(`  final    : ${res.status} ${res.headers.get('content-type')}`)
    console.log(`  finalUrl : ${res.url}`)
    console.log(`  title    : ${(body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim().slice(0, 90)}`)
    console.log(`  bytes    : ${body.length}`)
    console.log(`  <entry>  : ${(body.match(/<entry\b/g) || []).length}`)
    console.log(`  t3_ hits : ${(body.match(/t3_[a-z0-9]+/g) || []).length}`)
    console.log(`  fullname : ${(body.match(/data-fullname="t3_[a-z0-9]+"/g) || []).length}`)
    console.log(`  /comments: ${(body.match(/\/comments\/[a-z0-9]+\//g) || []).length}`)
    const first = body.match(/data-fullname="t3_([a-z0-9]+)"[\s\S]{0,2000}?data-permalink="([^"]+)"/)
    if (first) console.log(`  sample   : t3_${first[1]}  ${first[2]}`)
    const t = body.match(/<a[^>]*class="[^"]*title[^"]*"[^>]*>([^<]{5,80})</)
    if (t) console.log(`  sampleTtl: ${t[1]}`)
  } catch (e) {
    console.log(`  ERR ${e.cause?.code || e.name} ${e.message}`)
  }
  await sleep(3000)
}
