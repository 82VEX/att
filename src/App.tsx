import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, CATEGORY_GROUPS, SOURCES } from '../shared/taxonomy.js'
import { isMain, collapseDuplicates } from '../shared/notability.js'
import { getTheme, setTheme, prefs, type Theme } from './lib/prefs'
import { loadData } from './lib/data'
import { dayKey, formatDayHeading } from './lib/format'
import { Card } from './components/Card'
import { ItemPopover } from './components/ItemPopover'
import { sourceMeta } from './components/SourceGlyph'
import type { Item, Payload } from './types'

type Category = { key: string; group: string; label: string }
type Source = { key: string; label: string; color: string }

const PAGE = 120 // cards rendered before "더 보기"

/** all = everything, hide = safe only, only = adults only. */
type View = 'main' | 'all'
type NsfwMode = 'all' | 'hide' | 'only'
const NSFW_MODES: { key: NsfwMode; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'hide', label: '19금 제외' },
  { key: 'only', label: '19금만' },
]

export default function App() {
  const [theme, setThemeState] = useState<Theme>(() => getTheme())
  const [payload, setPayload] = useState<Payload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeCats, setActiveCats] = useState<string[]>([])
  const [activeSources, setActiveSources] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [nsfwMode, setNsfwMode] = useState<NsfwMode>(() => prefs.read<NsfwMode>('nsfwMode', 'all'))
  const [blurNsfw, setBlurNsfw] = useState(() => prefs.read('blurNsfw', false))
  const [year, setYear] = useState<number | 'all'>('all')
  const [month, setMonth] = useState<number | 'all'>('all')
  const [collapsed, setCollapsed] = useState<string[]>(() => prefs.read<string[]>('collapsedDays', []))
  const [view, setView] = useState<View>(() => prefs.read<View>('view', 'main'))
  const [inspect, setInspect] = useState<{ item: Item; x: number; y: number } | null>(null)

  useEffect(() => setTheme(theme), [theme])
  useEffect(() => prefs.write('nsfwMode', nsfwMode), [nsfwMode])
  useEffect(() => prefs.write('blurNsfw', blurNsfw), [blurNsfw])
  useEffect(() => prefs.write('collapsedDays', collapsed), [collapsed])
  useEffect(() => prefs.write('view', view), [view])

  useEffect(() => {
    loadData()
      .then((res) => {
        if (res.kind === 'ok') setPayload(res.payload)
        else setError('이 데이터는 비밀번호로 잠겨 있습니다.')
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

  // The adult filter applies before the counts and chips, so the numbers in the
  // sidebar always match what the grid will actually show.
  const afterNsfw = useMemo(() => {
    const items = payload?.items ?? []
    if (nsfwMode === 'hide') return items.filter((i) => !i.nsfw)
    if (nsfwMode === 'only') return items.filter((i) => i.nsfw)
    return items
  }, [payload, nsfwMode])

  const nsfwCount = useMemo(() => (payload?.items ?? []).filter((i) => i.nsfw).length, [payload])

  // "메인" keeps only the big announcements and the genuinely unusual tools, and
  // folds repeat releases of the same thing into one card. "전체보기" is the raw
  // firehose. Nothing is ever discarded - the two views just split the room.
  const scoped = useMemo<Item[]>(() => {
    if (view === 'all') return afterNsfw
    return collapseDuplicates(afterNsfw.filter(isMain))
  }, [afterNsfw, view])

  const mainCount = useMemo(
    () => (view === 'main' ? scoped.length : collapseDuplicates(afterNsfw.filter(isMain)).length),
    [scoped, afterNsfw, view]
  )

  // Year/month options come from the pre-date-filter set, so picking a year never
  // makes the other years disappear from the bar.
  const periods = useMemo(() => {
    const byYear = new Map<number, Map<number, number>>()
    for (const item of scoped) {
      const d = new Date(item.publishedAt)
      const y = d.getFullYear()
      const m = d.getMonth() + 1
      if (!byYear.has(y)) byYear.set(y, new Map())
      const months = byYear.get(y)!
      months.set(m, (months.get(m) ?? 0) + 1)
    }
    const years = [...byYear.keys()].sort((a, b) => b - a)
    return { years, byYear }
  }, [scoped])

  const monthsOfYear = useMemo(() => {
    if (year === 'all') return []
    const months = periods.byYear.get(year)
    return months ? [...months.entries()].sort((a, b) => b[0] - a[0]) : []
  }, [periods, year])

  const visible = useMemo(() => {
    if (year === 'all') return scoped
    return scoped.filter((item) => {
      const d = new Date(item.publishedAt)
      if (d.getFullYear() !== year) return false
      return month === 'all' || d.getMonth() + 1 === month
    })
  }, [scoped, year, month])

  // Only show source chips for sources that actually produced something.
  const presentSources = useMemo(() => {
    const seen = new Set(visible.map((i) => i.source))
    return (SOURCES as Source[]).filter((s) => seen.has(s.key))
  }, [visible])

  const counts = useMemo(() => {
    const byCat = new Map<string, number>()
    for (const item of visible) {
      for (const c of item.categories) byCat.set(c, (byCat.get(c) ?? 0) + 1)
    }
    return byCat
  }, [visible])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return visible.filter((item) => {
      if (activeCats.length && !item.categories.some((c) => activeCats.includes(c))) return false
      if (activeSources.length && !activeSources.includes(item.source)) return false
      if (q) {
        const hay = `${item.title} ${item.author ?? ''} ${item.baseModel ?? ''} ${item.tags.join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [visible, activeCats, activeSources, query])

  useEffect(() => setLimit(PAGE), [activeCats, activeSources, query, nsfwMode, year, month, view])

  const dayKeys = useMemo(() => [...new Set(filtered.map((i) => dayKey(i.publishedAt)))], [filtered])
  const allCollapsed = dayKeys.length > 0 && dayKeys.every((k) => collapsed.includes(k))

  // Group the visible slice by day, preserving the newest-first order.
  const days = useMemo(() => {
    const out: { key: string; items: Item[] }[] = []
    for (const item of filtered.slice(0, limit)) {
      const k = dayKey(item.publishedAt)
      if (out.at(-1)?.key !== k) out.push({ key: k, items: [] })
      out.at(-1)!.items.push(item)
    }
    return out
  }, [filtered, limit])

  return (
    <div className="flex h-full flex-col">
      <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white/85 px-4 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/85">
        <div className="flex shrink-0 items-center gap-2.5">
          <Mark />
          <div className="leading-none">
            <div className="text-[17px] font-bold tracking-tight">ATT</div>
            <div className="mt-0.5 text-[10px] font-medium tracking-wide text-neutral-500 dark:text-neutral-400">
              AI TREND TRACKER
            </div>
          </div>
        </div>

        <div className="ml-3 flex shrink-0 items-center rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-900">
          <ViewTab active={view === 'main'} onClick={() => setView('main')} count={mainCount}>
            메인
          </ViewTab>
          <ViewTab active={view === 'all'} onClick={() => setView('all')} count={afterNsfw.length}>
            전체보기
          </ViewTab>
        </div>

        <div className="relative ml-2 hidden max-w-sm flex-1 md:block">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="모델 · LoRA · 노드 검색"
            className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-100 px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-cyan-500 dark:border-neutral-800 dark:bg-neutral-900"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
            >
              ✕
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {payload && (
            <span className="hidden text-xs text-neutral-500 sm:block dark:text-neutral-400">
              {filtered.length.toLocaleString()}개
            </span>
          )}
          <button
            onClick={() => setThemeState(theme === 'dark' ? 'light' : 'dark')}
            title={theme === 'dark' ? '밝은 모드로' : '다크 모드로'}
            className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-900"
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-60 shrink-0 overflow-y-auto border-r border-neutral-200 p-3 lg:block dark:border-neutral-800">
          <SidebarButton active={activeCats.length === 0} onClick={() => setActiveCats([])} bold>
            전체
            <span className="ml-auto text-[11px] text-neutral-400">{payload ? visible.length : ''}</span>
          </SidebarButton>

          {CATEGORY_GROUPS.map((group) => {
            const rows = (CATEGORIES as Category[]).filter((c) => c.group === group && (counts.get(c.key) ?? 0) > 0)
            if (!rows.length) return null
            return (
              <div key={group} className="mt-3">
                <div className="px-3 py-1.5 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">
                  {group}
                </div>
                {rows.map((c) => {
                  const on = activeCats.includes(c.key)
                  return (
                    <SidebarButton key={c.key} active={on} onClick={() => setActiveCats(toggle(activeCats, c.key))}>
                      <CheckBox on={on} />
                      {c.label}
                      <span className="ml-auto text-[11px] text-neutral-400">{counts.get(c.key)}</span>
                    </SidebarButton>
                  )
                })}
              </div>
            )
          })}
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 px-4 py-2.5 dark:border-neutral-800">
            <Chip active={activeSources.length === 0} onClick={() => setActiveSources([])}>
              전체
            </Chip>
            {presentSources.map((s) => (
              <Chip
                key={s.key}
                active={activeSources.includes(s.key)}
                onClick={() => setActiveSources(toggle(activeSources, s.key))}
                dot={s.color}
              >
                {s.label}
              </Chip>
            ))}

            <div className="ml-auto flex items-center gap-1.5">
              {nsfwMode !== 'hide' && (
                <button
                  onClick={() => setBlurNsfw(!blurNsfw)}
                  title={blurNsfw ? '19금 썸네일 블러 해제' : '19금 썸네일 블러 처리'}
                  className={`grid h-7 w-7 place-items-center rounded-full ${
                    blurNsfw
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-neutral-100 text-neutral-500 hover:bg-neutral-200 dark:bg-neutral-900 dark:hover:bg-neutral-800'
                  }`}
                >
                  <EyeIcon off={blurNsfw} />
                </button>
              )}
              <div className="flex h-7 items-center rounded-full bg-neutral-100 p-0.5 dark:bg-neutral-900">
                {NSFW_MODES.map((m) => (
                  <button
                    key={m.key}
                    onClick={() => setNsfwMode(m.key)}
                    className={`h-6 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition ${
                      nsfwMode === m.key
                        ? m.key === 'all'
                          ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-white'
                          : 'bg-rose-600 text-white'
                        : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <span className="hidden text-[11px] text-neutral-400 xl:inline">
                19금 {nsfwCount.toLocaleString()}개
              </span>
            </div>
          </div>

          {/* ── Period filter: year, then month within that year ─ */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
            <span className="mr-1 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">기간</span>
            <Chip
              active={year === 'all'}
              onClick={() => {
                setYear('all')
                setMonth('all')
              }}
            >
              전체
            </Chip>
            {periods.years.map((y) => (
              <Chip
                key={y}
                active={year === y}
                onClick={() => {
                  setYear(y)
                  setMonth('all')
                }}
              >
                {y}년
              </Chip>
            ))}

            {year !== 'all' && monthsOfYear.length > 0 && (
              <>
                <span className="mx-1.5 h-4 w-px bg-neutral-300 dark:bg-neutral-700" />
                <Chip active={month === 'all'} onClick={() => setMonth('all')}>
                  월 전체
                </Chip>
                {monthsOfYear.map(([m, n]) => (
                  <Chip key={m} active={month === m} onClick={() => setMonth(m)}>
                    {m}월
                    <span className={month === m ? 'opacity-60' : 'text-neutral-400'}>{n}</span>
                  </Chip>
                ))}
              </>
            )}

            <button
              onClick={() => setCollapsed(allCollapsed ? [] : dayKeys)}
              className="ml-auto h-7 shrink-0 rounded-full px-3 text-xs font-medium text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900"
            >
              {allCollapsed ? '모두 펼치기' : '모두 접기'}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {error && <Notice>{error}</Notice>}
            {!payload && !error && <Notice>데이터를 불러오는 중…</Notice>}
            {payload && filtered.length === 0 && <Notice>조건에 맞는 항목이 없습니다.</Notice>}

            {days.map((day) => {
              const isCollapsed = collapsed.includes(day.key)
              return (
                <section key={day.key} className={isCollapsed ? 'mb-2' : 'mb-7'}>
                  <button
                    onClick={() => setCollapsed(toggle(collapsed, day.key))}
                    className="sticky top-0 z-10 -mx-4 mb-3 flex w-[calc(100%+2rem)] items-center gap-3 bg-neutral-50/90 px-4 py-1.5 text-left backdrop-blur dark:bg-neutral-950/90"
                  >
                    <h2 className="text-sm font-bold">{formatDayHeading(day.key)}</h2>
                    <span className="text-[11px] text-neutral-400">{day.items.length}개</span>
                    <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
                    <span className="flex shrink-0 items-center gap-1 text-[11px] text-neutral-400">
                      {isCollapsed ? '펼치기' : '접기'}
                      <Chevron open={!isCollapsed} />
                    </span>
                  </button>
                  {!isCollapsed && (
                    <div
                      className={
                        view === 'all'
                          ? 'grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 2xl:grid-cols-10'
                          : 'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                      }
                    >
                      {day.items.map((item) => (
                        <Card
                          key={item.id}
                          item={item}
                          blurNsfw={blurNsfw}
                          dense={view === 'all'}
                          onInspect={(it, x, y) => setInspect({ item: it, x, y })}
                        />
                      ))}
                    </div>
                  )}
                </section>
              )
            })}

            {filtered.length > limit && (
              <div className="py-6 text-center">
                <button
                  onClick={() => setLimit((n) => n + PAGE)}
                  className="rounded-lg border border-neutral-300 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  더 보기 ({(filtered.length - limit).toLocaleString()}개 남음)
                </button>
              </div>
            )}

            {payload && (
              <p className="pb-4 text-center text-[11px] text-neutral-400">
                마지막 수집 {new Date(payload.generatedAt).toLocaleString('ko-KR')} ·{' '}
                {payload.sources
                  .filter((s) => s.status === 'ok')
                  .map((s) => `${sourceMeta(s.source).label} ${s.count}`)
                  .join(' · ')}
              </p>
            )}
          </div>
        </main>
      </div>

      {inspect && (
        <ItemPopover
          key={inspect.item.id}
          item={inspect.item}
          x={inspect.x}
          y={inspect.y}
          onClose={() => setInspect(null)}
        />
      )}
    </div>
  )
}

function ViewTab({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean
  onClick: () => void
  count: number
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
        active
          ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-neutral-100'
          : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
      }`}
    >
      {children}
      <span className={active ? 'text-[10px] text-amber-600 dark:text-amber-500' : 'text-[10px] text-neutral-400'}>
        {count.toLocaleString()}
      </span>
    </button>
  )
}

function SidebarButton({
  active,
  bold,
  onClick,
  children,
}: {
  active: boolean
  bold?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm ${bold ? 'font-semibold' : ''} ${
        active
          ? 'bg-cyan-500/10 font-medium text-cyan-700 dark:text-cyan-300'
          : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900'
      }`}
    >
      {children}
    </button>
  )
}

function CheckBox({ on }: { on: boolean }) {
  return (
    <span
      className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] border ${
        on ? 'border-cyan-500 bg-cyan-500' : 'border-neutral-300 dark:border-neutral-700'
      }`}
    >
      {on && (
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-white">
          <path d="M1 5l2.5 2.5L9 2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      )}
    </span>
  )
}

function Chip({
  active,
  dot,
  onClick,
  children,
}: {
  active: boolean
  dot?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium ${
        active
          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
          : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800'
      }`}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} />}
      {children}
    </button>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="py-16 text-center text-sm text-neutral-400">{children}</p>
}

function Mark() {
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7">
      <circle cx="14" cy="14" r="12.5" className="fill-none stroke-neutral-300 dark:stroke-neutral-700" strokeWidth="1" />
      <circle cx="14" cy="14" r="7" className="fill-none stroke-neutral-300 dark:stroke-neutral-700" strokeWidth="1" />
      <path d="M14 14 L14 1.5 A12.5 12.5 0 0 1 25.4 9 Z" className="fill-amber-500/70" />
      <circle cx="14" cy="14" r="2.2" className="fill-amber-400" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
    </svg>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-3.5 w-3.5 transition-transform ${open ? '' : '-rotate-90'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
      {off && <path d="M4 20 20 4" strokeWidth="2.2" />}
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
    </svg>
  )
}
