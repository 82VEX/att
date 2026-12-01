const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** Stable YYYY-MM-DD bucket in the viewer's own timezone. */
export function dayKey(iso: string): string {
  const d = new Date(iso)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function formatDayHeading(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const today = new Date()
  const todayKey = dayKey(today.toISOString())
  const yesterday = new Date(today.getTime() - 86400000)

  if (key === todayKey) return `오늘 · ${m}월 ${d}일 (${WEEKDAYS[date.getDay()]})`
  if (key === dayKey(yesterday.toISOString())) return `어제 · ${m}월 ${d}일 (${WEEKDAYS[date.getDay()]})`
  if (y === today.getFullYear()) return `${m}월 ${d}일 (${WEEKDAYS[date.getDay()]})`
  return `${y}년 ${m}월 ${d}일 (${WEEKDAYS[date.getDay()]})`
}

export function shortDate(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

/** 1234 -> 1.2k, 1234567 -> 1.2M */
export function compact(n: number | undefined): string {
  if (!n || n < 0) return '0'
  if (n < 1000) return String(n)
  if (n < 1_000_000) {
    const v = n / 1000
    return `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}k`
  }
  const v = n / 1_000_000
  return `${v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)}M`
}

/** A single headline number per item, picking whatever that source actually reports. */
export function headlineStat(stats: Record<string, number | undefined>): { icon: 'heart' | 'star' | 'down' | 'up'; value: string } | null {
  if (stats.stars) return { icon: 'star', value: compact(stats.stars) }
  if (stats.downloads) return { icon: 'down', value: compact(stats.downloads) }
  if (stats.likes) return { icon: 'heart', value: compact(stats.likes) }
  if (stats.score) return { icon: 'up', value: compact(stats.score) }
  if (stats.views) return { icon: 'up', value: compact(stats.views) }
  return null
}
