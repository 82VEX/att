import { useRef, useState } from 'react'
import type { Item } from '../types'
import { compact, headlineStat, shortDate } from '../lib/format'
import { SourceGlyph, ThumbFallback, sourceMeta } from './SourceGlyph'

export function Card({ item, blurNsfw }: { item: Item; blurNsfw: boolean }) {
  const meta = sourceMeta(item.source)
  const stat = headlineStat(item.stats)
  // A thumbnail that 404s (deleted repo file, expired CDN link) falls back to the logo.
  const [thumbFailed, setThumbFailed] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const showThumb = item.thumb && !thumbFailed
  const censor = blurNsfw && item.nsfw

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      title={item.description || item.title}
      onMouseEnter={() => void videoRef.current?.play().catch(() => {})}
      onMouseLeave={() => videoRef.current?.pause()}
      className="group flex aspect-square flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700"
    >
      {/* ── top half: thumbnail ─────────────────────────────── */}
      <div className="relative h-1/2 w-full shrink-0 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
        {showThumb ? (
          item.thumbKind === 'video' ? (
            <video
              ref={videoRef}
              src={item.thumb!}
              muted
              loop
              playsInline
              preload="metadata"
              onError={() => setThumbFailed(true)}
              className={`h-full w-full object-cover transition group-hover:scale-105 ${censor ? 'blur-xl' : ''}`}
            />
          ) : (
            <img
              src={item.thumb!}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className={`h-full w-full object-cover transition group-hover:scale-105 ${censor ? 'blur-xl' : ''}`}
            />
          )
        ) : (
          <ThumbFallback source={item.source} title={item.title} />
        )}

        {item.thumbKind === 'video' && showThumb && (
          <span className="absolute top-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-sm">
            ▶ 영상
          </span>
        )}
        {item.nsfw && (
          <span className="absolute top-1.5 right-1.5 rounded bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
            18+
          </span>
        )}
      </div>

      {/* ── bottom half: text ───────────────────────────────── */}
      <div className="flex min-h-0 flex-1 flex-col px-2.5 py-2">
        <h3 className="line-clamp-2 text-[13px] leading-snug font-semibold break-words text-neutral-900 dark:text-neutral-100">
          {item.title}
        </h3>

        {(item.baseModel || item.subtitle) && (
          <p className="mt-1 line-clamp-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            {item.baseModel || item.subtitle}
          </p>
        )}

        <div className="mt-auto flex items-center gap-1.5 pt-1.5 text-[10px] text-neutral-500 dark:text-neutral-400">
          <span className="flex items-center gap-1 font-medium" style={{ color: meta.color }}>
            <SourceGlyph source={item.source} className="h-3 w-3" />
          </span>
          <span className="truncate">{item.author ?? meta.label}</span>
          <span className="ml-auto shrink-0 tabular-nums">{shortDate(item.publishedAt)}</span>
          {stat && (
            <span className="flex shrink-0 items-center gap-0.5 tabular-nums">
              <StatIcon kind={stat.icon} />
              {stat.value}
            </span>
          )}
        </div>
      </div>
    </a>
  )
}

function StatIcon({ kind }: { kind: 'heart' | 'star' | 'down' | 'up' }) {
  const cls = 'h-2.5 w-2.5'
  if (kind === 'star')
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
        <path d="m12 2 3 6.6 7 .8-5.2 4.7 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9.4l7-.8L12 2Z" />
      </svg>
    )
  if (kind === 'down')
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
        <path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16" />
      </svg>
    )
  if (kind === 'heart')
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
        <path d="M12 21s-8-5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 3.5C20 16 12 21 12 21Z" />
      </svg>
    )
  return (
    <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
      <path d="m12 4 8 9h-5v7H9v-7H4l8-9Z" />
    </svg>
  )
}

export { compact }
