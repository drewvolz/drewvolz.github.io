#!/usr/bin/env node

/**
 * Build script for posts
 *
 * Reads markdown files from content/, converts to HTML,
 * updates data/posts.json, and regenerates posts/rss.xml
 *
 * Usage: node scripts/build-posts.mjs
 *
 * Zero external dependencies.
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs'
import { join, basename } from 'path'

const ROOT = new URL('..', import.meta.url).pathname
const CONTENT_DIR = join(ROOT, 'content')
const POSTS_JSON = join(ROOT, 'data', 'posts.json')
const RSS_XML = join(ROOT, 'posts', 'rss.xml')

// =============================================================================
// Minimal Markdown Parser
// =============================================================================

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function parseInline(text) {
  // Code spans first (to avoid processing their contents)
  // Escape HTML inside code spans so <foo> renders literally
  text = text.replace(/`([^`]+)`/g, (_, code) => `<code>${escapeHtml(code)}</code>`)

  // Bold and italic
  text = text.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>')

  // Links [text](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')

  return text
}

function parseMarkdown(md) {
  const lines = md.split('\n')
  const html = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const codeLines = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      const code = escapeHtml(codeLines.join('\n'))
      const langAttr = lang ? ` class="language-${lang}"` : ''
      html.push(`<pre><code${langAttr}>${code}</code></pre>`)
      i++
      continue
    }

    // Headings
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const text = parseInline(headingMatch[2])
      html.push(`<h${level}>${text}</h${level}>`)
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      html.push('<hr>')
      i++
      continue
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines = []
      while (i < lines.length && lines[i].startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''))
        i++
      }
      const quoteContent = parseMarkdown(quoteLines.join('\n'))
      html.push(`<blockquote>${quoteContent}</blockquote>`)
      continue
    }

    // Unordered list
    if (/^[-*+]\s/.test(line)) {
      const items = []
      while (i < lines.length && /^[-*+]\s/.test(lines[i])) {
        items.push(parseInline(lines[i].replace(/^[-*+]\s/, '')))
        i++
      }
      html.push('<ul>' + items.map(item => `<li>${item}</li>`).join('') + '</ul>')
      continue
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items = []
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(parseInline(lines[i].replace(/^\d+\.\s/, '')))
        i++
      }
      html.push('<ol>' + items.map(item => `<li>${item}</li>`).join('') + '</ol>')
      continue
    }

    // Raw HTML block (pre, table, div, etc.) - pass through verbatim
    if (/^<(pre|table|div|aside|section|figure|iframe)[\s>]/i.test(line.trim())) {
      const tagMatch = line.trim().match(/^<(\w+)/)
      const tagName = tagMatch[1].toLowerCase()
      const closeTag = `</${tagName}>`
      const blockLines = [line]
      i++
      while (i < lines.length && !lines[i].includes(closeTag)) {
        blockLines.push(lines[i])
        i++
      }
      if (i < lines.length) {
        blockLines.push(lines[i])
        i++
      }
      let block = blockLines.join('\n')
      // Trim whitespace inside <pre><code> blocks
      if (tagName === 'pre') {
        block = block.replace(/(<code[^>]*>)\n/, '$1')
        block = block.replace(/\n(<\/code>)/, '$1')
      }
      html.push(block)
      continue
    }

    // Empty line
    if (line.trim() === '') {
      i++
      continue
    }

    // Paragraph - collect consecutive non-empty lines
    const paragraphLines = []
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
      paragraphLines.push(lines[i])
      i++
    }
    if (paragraphLines.length > 0) {
      const text = parseInline(paragraphLines.join(' '))
      html.push(`<p>${text}</p>`)
    }
  }

  return html.join('\n')
}

function isBlockStart(line) {
  return (
    line.startsWith('```') ||
    line.startsWith('#') ||
    line.startsWith('>') ||
    /^[-*+]\s/.test(line) ||
    /^\d+\.\s/.test(line) ||
    /^(-{3,}|\*{3,}|_{3,})$/.test(line.trim()) ||
    /^<(pre|table|div|aside|section|figure|iframe)[\s>]/i.test(line.trim())
  )
}

// =============================================================================
// Build Logic
// =============================================================================

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!match) {
    return { frontmatter: {}, body: content }
  }

  const frontmatterStr = match[1]
  const body = match[2]
  const frontmatter = {}

  for (const line of frontmatterStr.split('\n')) {
    const colonIndex = line.indexOf(':')
    if (colonIndex === -1) continue

    const key = line.slice(0, colonIndex).trim()
    let value = line.slice(colonIndex + 1).trim()

    // Parse arrays like [tag1, tag2]
    if (value.startsWith('[') && value.endsWith(']')) {
      value = value.slice(1, -1).split(',').map(s => s.trim())
    }
    // Parse booleans
    else if (value === 'true') {
      value = true
    } else if (value === 'false') {
      value = false
    }

    frontmatter[key] = value
  }

  return { frontmatter, body }
}

function buildPost(filename) {
  const filepath = join(CONTENT_DIR, filename)
  const raw = readFileSync(filepath, 'utf-8')
  const { frontmatter, body } = parseFrontmatter(raw)

  const id = basename(filename, '.md')
  const htmlContent = parseMarkdown(body.trim())

  return {
    id,
    title: frontmatter.title || id,
    date: frontmatter.date || new Date().toISOString().split('T')[0],
    author: frontmatter.author || 'Drew Volz',
    tags: frontmatter.tags || [],
    excerpt: frontmatter.excerpt || '',
    content: htmlContent,
    published: frontmatter.published !== false
  }
}

function collectTags(posts) {
  const tagSet = new Set()
  for (const post of posts) {
    for (const tag of post.tags) {
      tagSet.add(tag)
    }
  }

  return Array.from(tagSet).sort().map(id => ({
    id,
    label: id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  }))
}

function formatRssDate(dateStr) {
  const date = new Date(dateStr)
  return date.toUTCString()
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function generateRss(posts) {
  const publishedPosts = posts
    .filter(p => p.published)
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  const now = new Date().toUTCString()

  const items = publishedPosts.map(post => `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>https://drewvolz.com/posts/post.html?post=${post.id}</link>
      <guid>https://drewvolz.com/posts/post.html?post=${post.id}</guid>
      <pubDate>${formatRssDate(post.date)}</pubDate>
      <description>${escapeXml(post.excerpt)}</description>
    </item>`).join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Drew Volz</title>
    <link>https://drewvolz.com/posts/</link>
    <description>Posts by Drew</description>
    <language>en-us</language>
    <lastBuildDate>${now}</lastBuildDate>
    <atom:link href="https://drewvolz.com/posts/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`
}

function main() {
  if (!existsSync(CONTENT_DIR)) {
    console.error(`Content directory not found: ${CONTENT_DIR}`)
    process.exit(1)
  }

  const files = readdirSync(CONTENT_DIR).filter(f => f.endsWith('.md'))

  if (files.length === 0) {
    console.log('No markdown files found in content/')
    return
  }

  console.log(`Processing ${files.length} post(s)...`)

  const posts = files.map(buildPost)
  const tags = collectTags(posts)

  // Sort posts by date (newest first)
  posts.sort((a, b) => new Date(b.date) - new Date(a.date))

  // Write posts.json
  const postsData = { posts, tags }
  writeFileSync(POSTS_JSON, JSON.stringify(postsData, null, 2) + '\n')
  console.log(`Updated ${POSTS_JSON}`)

  // Write rss.xml
  const rss = generateRss(posts)
  writeFileSync(RSS_XML, rss)
  console.log(`Updated ${RSS_XML}`)

  console.log('Done!')
}

try {
  main()
} catch (e) {
  log('Error building posts:', e);
}
