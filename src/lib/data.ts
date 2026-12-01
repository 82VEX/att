import type { Payload } from '../types'

const BASE = import.meta.env.BASE_URL

export type LoadResult = { kind: 'ok'; payload: Payload } | { kind: 'locked'; envelope: Envelope }

type Envelope = { v: number; iter: number; salt: string; iv: string; ct: string; compress?: string }

/**
 * Loads the collected data. Normally that's a plain JSON file. If the collector ran
 * with ATT_PASSPHRASE set, the plain file is absent and we get an encrypted envelope
 * instead - the caller then asks for the password and calls `unlock`.
 */
export async function loadData(): Promise<LoadResult> {
  const plain = await fetch(`${BASE}data/items.json`, { cache: 'no-cache' }).catch(() => null)
  if (plain?.ok) {
    const payload = (await plain.json()) as Payload
    if (Array.isArray(payload?.items)) return { kind: 'ok', payload }
  }

  const sealed = await fetch(`${BASE}data/items.enc.json`, { cache: 'no-cache' }).catch(() => null)
  if (sealed?.ok) return { kind: 'locked', envelope: (await sealed.json()) as Envelope }

  throw new Error('수집된 데이터 파일이 없습니다. `npm run collect`을 먼저 실행하세요.')
}

export async function unlock(envelope: Envelope, passphrase: string): Promise<Payload> {
  const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: b64(envelope.salt), iterations: envelope.iter, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  )
  // The collector appends the GCM auth tag to the ciphertext, which is exactly what
  // subtle.decrypt expects.
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(envelope.iv) }, key, b64(envelope.ct))

  let bytes = new Uint8Array(plain)
  if (envelope.compress === 'gzip') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  }
  return JSON.parse(new TextDecoder().decode(bytes)) as Payload
}
