// One-shot runner for the double-clickable launcher: install -> collect -> build -> serve.
// All user-facing text lives here rather than in the .bat, because cmd.exe mangles
// non-ASCII output but Node writes UTF-8 reliably.
import { spawnSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ROOT } from './lib/util.mjs'

const PORT = 4173
const skipServe = process.argv.includes('--no-serve')
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

// A machine copied from a corporate network drags its proxy settings along, and
// that proxy usually refuses everything. Collect directly instead.
for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
  delete process.env[k]
}

const line = (s = '') => console.log(s)
const rule = () => line('  ' + '─'.repeat(54))

function step(n, total, title) {
  line()
  rule()
  line(`  [${n}/${total}] ${title}`)
  rule()
  line()
}

function run(args, { fatal = true, label = '' } = {}) {
  const res = spawnSync(npm, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' })
  if (res.status !== 0) {
    if (fatal) {
      line()
      line(`  [!] ${label || args.join(' ')} 단계에서 문제가 발생했습니다.`)
      line('      위에 나온 메시지를 캡처해서 알려주시면 고쳐드립니다.')
      line()
      process.exit(1)
    }
    return false
  }
  return true
}

function lanAddress() {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal) return a.address
    }
  }
  return null
}

line()
line('  ╔══════════════════════════════════════════════════════╗')
line('  ║        ATT  ·  AI Trend Tracker                      ║')
line('  ╚══════════════════════════════════════════════════════╝')
line()
line(`  Node.js ${process.version}`)
line(`  폴더: ${ROOT}`)

const hasEnv = fs.existsSync(path.join(ROOT, '.env'))
line(`  API 키: ${hasEnv ? '.env 파일 발견' : '없음 (없어도 동작합니다)'}`)

// ── 1. deps ───────────────────────────────────────────────────────────────────
if (!fs.existsSync(path.join(ROOT, 'node_modules'))) {
  step(1, 3, '최초 설치 중입니다. 2~3분 걸립니다...')
  run(['install', '--no-fund', '--no-audit'], { label: '설치' })
} else {
  line('  설치 상태: 완료됨')
}

// ── 2. collect ────────────────────────────────────────────────────────────────
step(2, 3, '전 세계 AI 사이트에서 데이터를 모으는 중...')
line('  Hugging Face · Civitai · GitHub · Reddit · ComfyUI · fal.ai · YouTube')
line('  처음에는 3~5분 걸릴 수 있습니다. 중간에 실패하는 소스가 있어도 괜찮습니다.')
line()
const collected = run(['run', 'collect'], { fatal: false, label: '수집' })
if (!collected) {
  line()
  line('  [i] 수집 중 일부 문제가 있었지만, 받아온 데이터로 계속 진행합니다.')
}

// ── 3. build ──────────────────────────────────────────────────────────────────
step(3, 3, '사이트를 만드는 중...')
run(['run', 'build'], { label: '빌드' })

// ── serve ─────────────────────────────────────────────────────────────────────
const ip = lanAddress()
line()
line('  ╔══════════════════════════════════════════════════════╗')
line('  ║   완료!  브라우저가 자동으로 열립니다.               ║')
line('  ╚══════════════════════════════════════════════════════╝')
line()
line(`   이 PC에서:      http://localhost:${PORT}/att/`)
if (ip) line(`   폰·다른 기기:   http://${ip}:${PORT}/att/`)
line()
line('   · 이 창을 닫으면 사이트도 닫힙니다.')
line('   · 데이터를 새로 모으려면 이 파일을 다시 실행하세요.')
line()

if (skipServe) process.exit(0)

const url = `http://localhost:${PORT}/att/`
const opener =
  process.platform === 'win32'
    ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin'
      ? ['open', [url]]
      : ['xdg-open', [url]]
setTimeout(() => spawn(opener[0], opener[1], { detached: true, stdio: 'ignore' }).unref(), 1500)

const server = spawn(npm, ['run', 'preview', '--', '--port', String(PORT), '--host'], {
  cwd: ROOT,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
process.on('SIGINT', () => server.kill())
server.on('exit', (code) => process.exit(code ?? 0))
