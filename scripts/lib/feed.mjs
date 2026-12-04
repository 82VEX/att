import { decodeEntities, stripHtml } from './util.mjs'

// Small regex-based RSS/Atom reader. Good enough for well-formed feeds and keeps the
// collector dependency-free, which matters because this runs in GitHub Actions.

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  if (!m) return ''
  return decodeEntities(m[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1')).trim()
}

function attr(xml, name, key) {
  const m = xml.match(new RegExp(`<${name}\\b[^>]*\\b${key}=["']([^"']+)["']`, 'i'))
  return m ? decodeEntities(m[1]) : ''
}

export function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map((m) => m[0])
  return blocks.map((b) => {
    const link = tag(b, 'link') || attr(b, 'link', 'href') || tag(b, 'guid')
    // YouTube 는 본문을 <media:group><media:description> 안에 넣는다. 이게 없으면
    // 영상 카드의 설명이 통째로 비어버린다.
    const content =
      tag(b, 'content:encoded') ||
      tag(b, 'content') ||
      tag(b, 'description') ||
      tag(b, 'summary') ||
      tag(b, 'media:description')
    return {
      title: stripHtml(tag(b, 'title')),
      link: link.trim(),
      published: tag(b, 'published') || tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'dc:date') || '',
      description: stripHtml(content).slice(0, 600),
      author: stripHtml(tag(b, 'author') || tag(b, 'dc:creator') || attr(b, 'media:credit', 'role')),
      thumb:
        attr(b, 'media:thumbnail', 'url') ||
        attr(b, 'media:content', 'url') ||
        attr(b, 'enclosure', 'url') ||
        firstImgSrc(content),
      raw: b,
    }
  })
}

function firstImgSrc(html) {
  const m = String(html || '').match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)
  return m ? decodeEntities(m[1]) : ''
}

export { tag as xmlTag, attr as xmlAttr }
