import { SOURCES } from '../../shared/taxonomy.js'

type Source = { key: string; label: string; color: string }

const BY_KEY = new Map<string, Source>((SOURCES as Source[]).map((s) => [s.key, s]))

export function sourceMeta(key: string): Source {
  return BY_KEY.get(key) ?? { key, label: key, color: '#737373' }
}

/**
 * Recognisable mark per source. Where a brand logo is a simple shape we draw it;
 * otherwise we fall back to a monogram, which still reads clearly at thumbnail size.
 */
export function SourceGlyph({ source, className = '' }: { source: string; className?: string }) {
  switch (source) {
    case 'github':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden>
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.34c-2.23.49-2.7-1.08-2.7-1.08-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.81.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .66-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.54-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
      )
    case 'reddit':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm5.6 9.1a1.5 1.5 0 0 1-.6 1.2c0 .1.1.3.1.5 0 2.3-2.7 4.2-6 4.2s-6-1.9-6-4.2c0-.2 0-.4.1-.5a1.5 1.5 0 1 1 2-2.1c1-.7 2.3-1.1 3.8-1.2l.8-3.6a.4.4 0 0 1 .5-.3l2.6.6a1.1 1.1 0 1 1-.2.9l-2.2-.5-.7 3c1.4 0 2.7.5 3.7 1.2a1.5 1.5 0 0 1 2.2 1.1Zm-7.9 1.3a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Zm4.6 0a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Zm.3 2a.4.4 0 0 0-.6 0c-.6.6-1.6.8-2 .8-.5 0-1.5-.2-2-.8a.4.4 0 0 0-.6.6c.8.8 2.1.9 2.6.9.5 0 1.8-.1 2.6-.9a.4.4 0 0 0 0-.6Z" />
        </svg>
      )
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8ZM10 15.3V8.7l5.5 3.3-5.5 3.3Z" />
        </svg>
      )
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.7-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z" />
        </svg>
      )
    case 'replicate':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <path d="M20 4v2.9H9.6V20H6.4V4H20Zm0 4.6v2.9h-6.9V20H9.9V8.6H20Zm0 4.6v2.9h-3.5V20h-3.2v-6.8H20Z" />
        </svg>
      )
    case 'rss':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
          <circle cx="6.5" cy="17.5" r="2.5" />
          <path d="M4 10.5v3.2a6.3 6.3 0 0 1 6.3 6.3h3.2A9.5 9.5 0 0 0 4 10.5Zm0-6.5v3.2A12.8 12.8 0 0 1 16.8 20H20A16 16 0 0 0 4 4Z" />
        </svg>
      )
    case 'huggingface':
      return (
        <span className={`grid place-items-center leading-none ${className}`} aria-hidden>
          <span style={{ fontSize: '0.95em' }}>🤗</span>
        </span>
      )
    default:
      return <Monogram source={source} className={className} />
  }
}

const MONOGRAM: Record<string, string> = {
  civitai: 'C',
  comfy: 'Cf',
  fal: 'fal',
  arxiv: 'aX',
  manual: '+',
}

function Monogram({ source, className }: { source: string; className?: string }) {
  const text = MONOGRAM[source] ?? sourceMeta(source).label.slice(0, 2)
  return (
    <span
      className={`grid place-items-center font-black leading-none tracking-tighter ${className}`}
      style={{ fontSize: text.length > 1 ? '0.52em' : '0.78em' }}
      aria-hidden
    >
      {text}
    </span>
  )
}

/** Big brand-tinted panel used when an item has no thumbnail of its own. */
export function ThumbFallback({ source, title }: { source: string; title: string }) {
  const meta = sourceMeta(source)
  return (
    <div
      className="relative grid h-full w-full place-items-center overflow-hidden"
      style={{ background: `linear-gradient(135deg, ${meta.color}26 0%, ${meta.color}0d 55%, transparent 100%)` }}
    >
      <div
        className="absolute -right-6 -bottom-8 opacity-[0.07]"
        style={{ color: meta.color, fontSize: 150, lineHeight: 1 }}
      >
        <SourceGlyph source={source} className="h-[1em] w-[1em]" />
      </div>
      <div className="relative flex flex-col items-center gap-1.5 px-3 text-center">
        <div style={{ color: meta.color, fontSize: 34, lineHeight: 1 }}>
          <SourceGlyph source={source} className="h-[1em] w-[1em]" />
        </div>
        <div className="text-[10px] font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          {meta.label}
        </div>
      </div>
      <span className="sr-only">{title}</span>
    </div>
  )
}
