/**
 * 화면을 눈으로 확인하려고 쓰는 도구. 폐쇄망이라 playwright 가 자기 브라우저를
 * 못 받아오므로, 이 PC 에 깔려 있는 Chrome 을 빌려 쓴다. 이 PC 의 Edge 는 92 버전이라
 * Tailwind v4 가 쓰는 CSS 를 못 읽고 화면이 통째로 깨진다.
 *
 * playwright 는 상시 의존성이 아니다. 쓸 때만: npm i -D playwright --no-save
 *
 *   npx vite preview --port 4455 --strictPort
 *   node scripts/shot.mjs
 */
import { chromium } from 'playwright'

const URL = process.env.SHOT_URL || 'http://127.0.0.1:4455/att/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })

await page.goto(URL, { waitUntil: 'domcontentloaded' })
// 폐쇄망에서는 썸네일 요청이 끝까지 안 끝나므로 networkidle 을 기다리면 안 된다.
// 카드가 붙을 시간만 넉넉히 준다.
await page.waitForTimeout(5000)
await page.screenshot({ path: 'shot-main.png' })
console.log('shot-main.png')

await page.getByText('전체보기', { exact: false }).first().click()
await page.waitForTimeout(3000)
await page.screenshot({ path: 'shot-all.png' })
console.log('shot-all.png')

await browser.close()
