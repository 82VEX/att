export type Stats = {
  likes?: number
  downloads?: number
  stars?: number
  forks?: number
  score?: number
  comments?: number
  views?: number
}

export type Item = {
  id: string
  title: string
  subtitle: string | null
  url: string
  source: string
  kind: string
  thumb: string | null
  thumbKind: 'image' | 'video'
  video: string | null
  publishedAt: string
  /** true when the source gave us no date and we fell back to collection time */
  datedFallback: boolean
  categories: string[]
  tags: string[]
  author: string | null
  description: string
  stats: Stats
  baseModel: string | null
  nsfw: boolean
  firstSeen: string
}

export type SourceReport = { source: string; status: string; count: number; ms?: number }

export type Payload = {
  generatedAt: string
  retentionDays: number
  count: number
  sources: SourceReport[]
  items: Item[]
}
