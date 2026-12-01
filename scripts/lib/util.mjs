import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..', '..')

export function log(scope, ...args) {
  console.log(`[${scope}]`, ...args)
}

/** fetch with a timeout, a UA, and retries on transient failures. */
export async function getJson(url, { headers = {}, timeout = 20000, retries = 2 } = {}) {
  return await request(url, { headers: { accept: 'application/json', ...headers }, timeout, retries }).then((r) => r.json())
}

export async function getText(url, { headers = {}, timeout = 20000, retries = 2 } = {}) {
  return await request(url, { headers, timeout, retries }).then((r) => r.text())
}

// Once a host proves unreachable (closed network, DNS block) or hands back a rate
// limit, every further call to it in this run fails instantly. Without this a
// firewalled source burns minutes on connect timeouts it can never recover from.
const deadHosts = new Map()

function hostOf(url) {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

function markDead(url, reason) {
  const host = hostOf(url)
  if (!deadHosts.has(host)) {
    deadHosts.set(host, reason)
    log('net', `${host} unreachable (${reason}) - skipping the rest of this run`)
  }
}

const UNREACHABLE = new Set([
  'UND_ERR_CONNECT_TIMEOUT',
  'ENOTFOUND',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ECONNRESET',
  'CERT_HAS_EXPIRED',
])

async function request(url, { headers, timeout, retries, method = 'GET', body }) {
  const dead = deadHosts.get(hostOf(url))
  if (dead) {
    const err = new Error(dead)
    err.fatal = true
    throw err
  }

  let lastErr
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeout)
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { 'user-agent': 'ATT/0.1 (AI Trend Tracker; personal dashboard)', ...headers },
        signal: ac.signal,
      })
      if (res.status === 429 || res.status === 403) {
        // Rate limited: nothing we do in this run will help.
        markDead(url, `HTTP ${res.status} rate limited`)
        const err = new Error(`HTTP ${res.status} rate limit exceeded`)
        err.status = res.status
        err.fatal = true
        throw err
      }
      if (res.status >= 500) throw new Error(`HTTP ${res.status} ${res.statusText}`)
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        const err = new Error(`HTTP ${res.status} ${res.statusText} ${text.slice(0, 200)}`)
        err.status = res.status
        err.fatal = true
        throw err
      }
      return res
    } catch (e) {
      lastErr = e
      const code = e.cause?.code || e.code
      if (UNREACHABLE.has(code) || (e.name === 'AbortError' && attempt > 0)) {
        markDead(url, code || 'timeout')
        e.fatal = true
      }
      if (e.fatal) break
      if (attempt < retries) await sleep(1200 * (attempt + 1))
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr
}

export async function postForm(url, params, { headers = {}, timeout = 20000 } = {}) {
  const res = await request(url, {
    method: 'POST',
    body: new URLSearchParams(params).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json', ...headers },
    timeout,
    retries: 1,
  })
  return res.json()
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function readJsonIfExists(file) {
  const p = path.isAbsolute(file) ? file : path.join(ROOT, file)
  if (!fs.existsSync(p)) return null
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch (e) {
    log('util', `failed to parse ${file}: ${e.message}`)
    return null
  }
}

export function writeJson(file, value) {
  const p = path.isAbsolute(file) ? file : path.join(ROOT, file)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, JSON.stringify(value), 'utf8')
  return p
}

export function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

export function stripHtml(s) {
  return decodeEntities(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
}

export function clampText(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export function daysAgoIso(days) {
  return new Date(Date.now() - days * 86400000).toISOString()
}
