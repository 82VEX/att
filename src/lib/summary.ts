import type { Item } from '../types'
import { CATEGORIES, SOURCES } from '../../shared/taxonomy.js'
import { compact, shortDate } from './format'

// 항목을 한국어로 설명해 주는 글을 만든다.
//
// 영어 원문을 번역하지는 않는다. 번역에는 API 키와 항목당 비용이 드는데, 수집은
// GitHub 서버에서 6시간마다 수천 건씩 돈다. 대신 항목마다 이미 붙어 있는 구조화된
// 정보(종류·분야·기반 모델·발표처·수치)를 한국어 문장으로 조립한다. 원문은 그대로
// 따로 보여준다.

const catLabel = new Map<string, string>(
  (CATEGORIES as { key: string; label: string }[]).map((c) => [c.key, c.label])
)
const srcLabel = new Map<string, string>(
  (SOURCES as { key: string; label: string }[]).map((s) => [s.key, s.label])
)

const KIND_KO: Record<string, string> = {
  model: '모델',
  lora: 'LoRA',
  workflow: '워크플로우',
  node: '노드', // 발표처가 이미 "ComfyUI" 라서 "ComfyUI 노드" 라고 쓰면 겹친다

  repo: '저장소',
  release: '릴리스',
  post: '글',
  video: '영상',
}

const STAT_KO: Record<string, string> = {
  downloads: '다운로드',
  likes: '좋아요',
  stars: '별',
  forks: '포크',
  score: '점수',
  comments: '댓글',
  views: '조회',
}

/** "영상 생성 · 보간 · 프레임" 처럼 분야를 한국어로 잇는다. */
function categoryText(item: Item): string {
  const labels = (item.categories ?? [])
    .map((c) => catLabel.get(c))
    .filter((v): v is string => Boolean(v))
  return labels.join(' · ')
}

/**
 * 원문 설명을 읽을 수 있게 다듬는다. GitHub 릴리스는 마크다운 변경 로그가
 * 통째로 들어오고, Hugging Face 는 "pipeline: text-to-image" 한 줄이 전부다.
 */
function cleanDescription(item: Item): string {
  let text = (item.description ?? '').trim()
  // 분야로 이미 보여주는 내용이라 중복이다.
  if (/^pipeline:/i.test(text)) return ''
  text = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // 이미지
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // 링크는 글자만 남긴다
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > 420 ? `${text.slice(0, 419)}…` : text
}

export type Summary = {
  /** 한국어 한두 문장 요약 */
  headline: string
  /** 표로 보여줄 항목들 */
  facts: { label: string; value: string }[]
  /** 다듬은 원문. 없으면 빈 문자열 */
  original: string
}

export function summarize(item: Item): Summary {
  const source = srcLabel.get(item.source) ?? item.source
  const kind = KIND_KO[item.kind] ?? item.kind
  const cats = categoryText(item)

  // "3D 생성 분야의 모델입니다" 처럼 쓴다. 분야와 종류를 그냥 붙이면 영상 항목이
  // "영상 생성 영상입니다" 가 되어 버린다.
  const what = cats ? `${cats} 분야의 ${kind}` : kind
  const sentences = [`${source}에 올라온 ${what}입니다.`]

  if (item.baseModel) sentences.push(`${item.baseModel} 기반입니다.`)

  const numbers = Object.entries(item.stats ?? {})
    .filter(([, v]) => typeof v === 'number' && v > 0)
    .map(([k, v]) => `${STAT_KO[k] ?? k} ${compact(v as number)}`)
  // 숫자 뒤에 을/를 을 붙이려면 읽는 소리를 알아야 한다("301" 은 '을', "302" 는 '를').
  // 조사가 필요 없는 형태로 쓴다.
  if (numbers.length) sentences.push(`현재 ${numbers.join(', ')}입니다.`)

  if (item.nsfw) sentences.push('19금으로 표시된 항목입니다.')

  const facts: { label: string; value: string }[] = []
  if (cats) facts.push({ label: '분야', value: cats })
  facts.push({ label: '종류', value: kind })
  if (item.baseModel) facts.push({ label: '기반 모델', value: item.baseModel })
  if (item.author) facts.push({ label: '만든 곳', value: item.author })
  facts.push({ label: '올라온 날', value: shortDate(item.publishedAt) })
  if (numbers.length) facts.push({ label: '수치', value: numbers.join(' · ') })
  if (item.tags?.length) facts.push({ label: '태그', value: item.tags.slice(0, 8).join(', ') })

  return { headline: sentences.join(' '), facts, original: cleanDescription(item) }
}
