// Everything the site remembers about you lives in the browser's localStorage.
// No server, no account - so these settings are per-device.

const PREFIX = 'att.'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* private browsing / quota - settings just won't persist */
  }
}

export type Theme = 'dark' | 'light'

export function getTheme(): Theme {
  try {
    const raw = localStorage.getItem(PREFIX + 'theme')
    if (raw === 'dark' || raw === 'light') return raw
  } catch {
    /* ignore */
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(PREFIX + 'theme', theme)
  } catch {
    /* ignore */
  }
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

export const prefs = { read, write }
