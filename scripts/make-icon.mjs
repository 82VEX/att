// Renders the ATT header mark (see src/App.tsx <Mark />) into public/att.ico
// and public/favicon.svg. Pure Node — no image libraries, so it also runs on
// the closed-network PC. Run with: npm run icon
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public')

// --- the logo, in the same 28x28 viewBox the header SVG uses -----------------
const VB = 28
const CX = 14
const CY = 14
const RING_OUTER = 12.5
const RING_INNER = 7
const DOT = 2.2
const STROKE = 1
// Wedge: from straight up (-90deg) to the arc end point (25.4, 9).
const WEDGE_FROM = -90
const WEDGE_TO = (Math.atan2(9 - CY, 25.4 - CX) * 180) / Math.PI

const BG = [10, 10, 10] // neutral-950, the site's dark background
const RING = [64, 64, 64] // neutral-700
const WEDGE = [245, 158, 11] // amber-500
const WEDGE_A = 0.7
const DOT_COLOR = [251, 191, 36] // amber-400

const TILE_RADIUS = 0.22 // rounded-square corner radius, as a fraction of size
const MARK_SCALE = 0.84 // how much of the tile the mark fills

function over(dst, i, color, alpha) {
  if (alpha <= 0) return
  for (let c = 0; c < 3; c++) {
    dst[i + c] = Math.round(dst[i + c] * (1 - alpha) + color[c] * alpha)
  }
  dst[i + 3] = Math.round(dst[i + 3] * (1 - alpha) + 255 * alpha)
}

function render(size) {
  const px = new Uint8Array(size * size * 4) // transparent
  const SS = 4 // supersampling per axis -> 16 samples per pixel
  const scale = (size * MARK_SCALE) / VB
  const offset = (size - VB * scale) / 2
  const corner = size * TILE_RADIUS

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0
      let ring = 0
      let wedge = 0
      let dot = 0

      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px_ = x + (sx + 0.5) / SS
          const py_ = y + (sy + 0.5) / SS

          // rounded-square tile
          const dx = Math.abs(px_ - size / 2) - (size / 2 - corner)
          const dy = Math.abs(py_ - size / 2) - (size / 2 - corner)
          if (Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) <= corner) bg++

          // mark coordinates
          const mx = (px_ - offset) / scale
          const my = (py_ - offset) / scale
          const r = Math.hypot(mx - CX, my - CY)

          if (
            Math.abs(r - RING_OUTER) <= STROKE / 2 ||
            Math.abs(r - RING_INNER) <= STROKE / 2
          ) {
            ring++
          }
          if (r <= RING_OUTER) {
            const ang = (Math.atan2(my - CY, mx - CX) * 180) / Math.PI
            if (ang >= WEDGE_FROM && ang <= WEDGE_TO) wedge++
          }
          if (r <= DOT) dot++
        }
      }

      const n = SS * SS
      const i = (y * size + x) * 4
      over(px, i, BG, bg / n)
      over(px, i, RING, ring / n)
      over(px, i, WEDGE, (wedge / n) * WEDGE_A)
      over(px, i, DOT_COLOR, dot / n)
    }
  }
  return px
}

// --- minimal PNG writer ------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let c = -1
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function toPng(px, size) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    Buffer.from(px.buffer, y * size * 4, size * 4).copy(
      raw,
      y * (size * 4 + 1) + 1
    )
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// --- classic BMP (DIB) icon entry --------------------------------------------
// Explorer draws PNG-compressed ICO entries unreliably for shortcut icons, so
// every size below 256 is stored the old way: bottom-up 32-bit BGRA plus the
// 1bpp AND mask that the format still requires.
function toDib(px, size) {
  const head = Buffer.alloc(40)
  head.writeUInt32LE(40, 0) // biSize
  head.writeInt32LE(size, 4) // biWidth
  head.writeInt32LE(size * 2, 8) // biHeight: colour rows + mask rows
  head.writeUInt16LE(1, 12) // biPlanes
  head.writeUInt16LE(32, 14) // biBitCount
  head.writeUInt32LE(0, 16) // biCompression: BI_RGB

  const xor = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    const src = y * size * 4
    const dst = (size - 1 - y) * size * 4 // bottom-up
    for (let x = 0; x < size; x++) {
      xor[dst + x * 4 + 0] = px[src + x * 4 + 2] // B
      xor[dst + x * 4 + 1] = px[src + x * 4 + 1] // G
      xor[dst + x * 4 + 2] = px[src + x * 4 + 0] // R
      xor[dst + x * 4 + 3] = px[src + x * 4 + 3] // A
    }
  }

  const maskRow = Math.ceil(size / 32) * 4 // rows padded to 4 bytes
  const and = Buffer.alloc(maskRow * size) // all zero = "use the alpha channel"

  head.writeUInt32LE(xor.length + and.length, 20) // biSizeImage
  return Buffer.concat([head, xor, and])
}

// --- ICO container -----------------------------------------------------------
function toIco(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(images.length, 4)

  let offset = 6 + images.length * 16
  const dir = []
  for (const { size, data } of images) {
    const e = Buffer.alloc(16)
    e[0] = size >= 256 ? 0 : size // 0 means 256
    e[1] = size >= 256 ? 0 : size
    e[2] = 0 // palette entries
    e[3] = 0 // reserved
    e.writeUInt16LE(1, 4) // colour planes
    e.writeUInt16LE(32, 6) // bits per pixel
    e.writeUInt32LE(data.length, 8)
    e.writeUInt32LE(offset, 12)
    dir.push(e)
    offset += data.length
  }
  return Buffer.concat([header, ...dir, ...images.map((i) => i.data)])
}

// --- favicon.svg (same mark, same dark tile) ---------------------------------
function toSvg() {
  const rgb = (c) => `rgb(${c.join(',')})`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="${rgb(BG)}"/>
  <g transform="translate(16 16) scale(0.84) translate(-14 -14)">
    <circle cx="14" cy="14" r="12.5" fill="none" stroke="${rgb(RING)}" stroke-width="1"/>
    <circle cx="14" cy="14" r="7" fill="none" stroke="${rgb(RING)}" stroke-width="1"/>
    <path d="M14 14 L14 1.5 A12.5 12.5 0 0 1 25.4 9 Z" fill="${rgb(WEDGE)}" fill-opacity="${WEDGE_A}"/>
    <circle cx="14" cy="14" r="2.2" fill="${rgb(DOT_COLOR)}"/>
  </g>
</svg>
`
}

mkdirSync(OUT_DIR, { recursive: true })

const sizes = [256, 128, 96, 64, 48, 40, 32, 24, 16]
const rendered = sizes.map((size) => ({ size, px: render(size) }))

// Every entry is a plain DIB, including 256. PNG-compressed entries are legal
// but some icon consumers quietly skip them, which is what made the desktop
// shortcut fall back to a blank icon.
const images = rendered.map(({ size, px }) => ({ size, data: toDib(px, size) }))

writeFileSync(resolve(OUT_DIR, 'att.ico'), toIco(images))
writeFileSync(resolve(OUT_DIR, 'favicon.svg'), toSvg())
writeFileSync(
  resolve(OUT_DIR, 'att-256.png'),
  toPng(rendered.find((r) => r.size === 256).px, 256)
)

console.log('wrote public/att.ico, public/favicon.svg, public/att-256.png')
console.log(`  ico sizes: ${sizes.join(', ')}`)
