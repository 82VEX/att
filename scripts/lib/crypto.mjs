import crypto from 'node:crypto'
import zlib from 'node:zlib'

export const KDF_ITERATIONS = 250_000

// Envelope: gzip(JSON) -> AES-256-GCM. The auth tag is appended to the ciphertext
// so WebCrypto's subtle.decrypt can consume it directly in the browser.
export function sealJson(value, passphrase) {
  if (!passphrase) throw new Error('ATT_PASSPHRASE is empty - refusing to write unencrypted data')
  const plain = zlib.gzipSync(Buffer.from(JSON.stringify(value), 'utf8'), { level: 9 })
  const salt = crypto.randomBytes(16)
  const iv = crypto.randomBytes(12)
  const key = crypto.pbkdf2Sync(passphrase, salt, KDF_ITERATIONS, 32, 'sha256')
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const body = Buffer.concat([cipher.update(plain), cipher.final()])
  const ct = Buffer.concat([body, cipher.getAuthTag()])
  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iter: KDF_ITERATIONS,
    cipher: 'AES-256-GCM',
    compress: 'gzip',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ct: ct.toString('base64'),
  }
}

export function openJson(envelope, passphrase) {
  const salt = Buffer.from(envelope.salt, 'base64')
  const iv = Buffer.from(envelope.iv, 'base64')
  const raw = Buffer.from(envelope.ct, 'base64')
  const body = raw.subarray(0, raw.length - 16)
  const tag = raw.subarray(raw.length - 16)
  const key = crypto.pbkdf2Sync(passphrase, salt, envelope.iter || KDF_ITERATIONS, 32, 'sha256')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(body), decipher.final()])
  const json = envelope.compress === 'gzip' ? zlib.gunzipSync(plain) : plain
  return JSON.parse(json.toString('utf8'))
}
