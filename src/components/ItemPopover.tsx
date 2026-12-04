import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Item } from '../types'
import { summarize } from '../lib/summary'
import { SourceGlyph, sourceMeta } from './SourceGlyph'

const MARGIN = 12 // 화면 가장자리와 띄울 간격

/**
 * 카드를 우클릭하면 그 자리에 뜨는 설명 창. 새 창이 아니라 페이지 안에 겹쳐
 * 그린다. 너비는 내용에 맞춰 늘어나되 상한을 두고, 길면 안에서 스크롤한다.
 */
export function ItemPopover({
  item,
  x,
  y,
  onClose,
}: {
  item: Item
  x: number
  y: number
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y, ready: false })
  const [copied, setCopied] = useState(false)
  const { headline, facts, original } = summarize(item)
  const meta = sourceMeta(item.source)

  // 커서 위치에 그리되, 화면 밖으로 나가면 반대쪽으로 접어 넣는다.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    let left = x
    let top = y
    if (left + width + MARGIN > window.innerWidth) left = x - width
    if (left < MARGIN) left = MARGIN
    if (top + height + MARGIN > window.innerHeight) top = window.innerHeight - height - MARGIN
    if (top < MARGIN) top = MARGIN
    setPos({ left, top, ready: true })
  }, [x, y, item.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    window.addEventListener('keydown', onKey)
    // capture 로 받아야 카드의 클릭(새 탭 열기)보다 먼저 닫을 수 있다.
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(item.url)
    } catch {
      // 클립보드 권한이 없을 때를 위한 대비책.
      const ta = document.createElement('textarea')
      ta.value = item.url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      ref={ref}
      role="dialog"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top, visibility: pos.ready ? 'visible' : 'hidden' }}
      className="fixed z-50 flex max-h-[70vh] w-max max-w-sm flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-900"
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium" style={{ color: meta.color }}>
          <SourceGlyph source={item.source} className="h-3.5 w-3.5" />
          {meta.label}
          {item.nsfw && (
            <span className="rounded bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">18+</span>
          )}
        </div>

        <h3 className="text-sm leading-snug font-bold break-words text-neutral-900 dark:text-neutral-100">
          {item.title}
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">{headline}</p>

        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          {facts.map((f) => (
            <div key={f.label} className="contents">
              <dt className="whitespace-nowrap text-neutral-400">{f.label}</dt>
              <dd className="break-words text-neutral-700 dark:text-neutral-300">{f.value}</dd>
            </div>
          ))}
        </dl>

        {original && (
          <div className="mt-3 border-t border-neutral-200 pt-2.5 dark:border-neutral-800">
            <div className="mb-1 text-[10px] text-neutral-400">원문 설명</div>
            <p className="text-[11px] leading-relaxed break-words text-neutral-600 dark:text-neutral-400">
              {original}
            </p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-950">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="flex-1 rounded-lg bg-neutral-900 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white"
        >
          Open URL
        </a>
        <button
          onClick={copyUrl}
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          {copied ? '복사됨 ✓' : 'Copy URL'}
        </button>
      </div>
    </div>
  )
}
