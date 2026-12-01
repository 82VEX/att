// Builds an update archive that holds CODE ONLY, for carrying changes from the
// closed-network machine to the internet-connected one.
//
//   npm run pack
//
// data/ is deliberately excluded: GitHub Actions owns the collected data and
// commits a fresh copy every run. Shipping the partial archive from a firewalled
// machine would overwrite good data with worse data.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { ROOT, log } from './lib/util.mjs'

const INCLUDE = [
  '.github',
  'public',
  'scripts',
  'shared',
  'src',
  '.env.example',
  '.gitignore',
  'index.html',
  'package.json',
  'package-lock.json',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  '실행방법.txt',
  '읽어주세요.txt',
  '깃허브 올리기.txt',
  '업데이트 방법.txt',
  '작업기록.md',
]

const EXCLUDE_RE = /(^|[\\/])(node_modules|dist|\.git|public[\\/]data)([\\/]|$)|\.tsbuildinfo$/

const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
const stage = path.join(os.tmpdir(), `att-pack-${stamp}`)
const stageInner = path.join(stage, 'att')
const desktop = path.join(os.homedir(), 'Desktop')
const outFile = path.join(fs.existsSync(desktop) ? desktop : ROOT, `ATT-업데이트-${stamp}.zip`)

fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(stageInner, { recursive: true })

let copied = 0
for (const name of INCLUDE) {
  const src = path.join(ROOT, name)
  if (!fs.existsSync(src)) {
    log('pack', `건너뜀 (없음): ${name}`)
    continue
  }
  fs.cpSync(src, path.join(stageInner, name), {
    recursive: true,
    filter: (p) => !EXCLUDE_RE.test(path.relative(ROOT, p)),
  })
  copied++
}

fs.rmSync(outFile, { force: true })
const ps = spawnSync(
  'powershell',
  [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path '${stageInner}' -DestinationPath '${outFile}' -Force`,
  ],
  { stdio: 'inherit' },
)
if (ps.status !== 0) {
  log('pack', 'PowerShell 압축에 실패했습니다. 아래 폴더를 직접 압축해 주세요:')
  log('pack', stageInner)
  process.exit(1)
}

const files = countFiles(stageInner)
function countFiles(dir) {
  let n = 0
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1
  }
  return n
}

console.log()
console.log('  ──────────────────────────────────────────────────────')
console.log('   업데이트 파일을 만들었습니다')
console.log('  ──────────────────────────────────────────────────────')
console.log()
console.log(`   위치:   ${outFile}`)
console.log(`   크기:   ${(fs.statSync(outFile).size / 1024).toFixed(0)} KB`)
console.log(`   파일:   ${files}개 (${copied}개 항목)`)
console.log()
console.log('   data 폴더는 일부러 빼두었습니다.')
console.log('   수집 데이터는 GitHub 이 관리하므로, 덮어쓰면 오히려 줄어듭니다.')
console.log()
console.log('   이 파일을 인터넷 PC로 옮긴 뒤')
console.log('   "업데이트 방법.txt" 를 따라 하시면 됩니다.')
console.log()
