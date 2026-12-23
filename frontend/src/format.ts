export const fmt = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('en-US'))

export const pct = (n: number | null | undefined) => (n == null ? '–' : `${Math.round(n * 100)}%`)

export function timeAgo(seconds: number): string {
  const diff = Math.max(0, Date.now() / 1000 - seconds)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`
  return `${Math.round(diff / 86400)} days ago`
}

export function monthYear(seconds: number): string {
  return new Date(seconds * 1000).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

/** Short glyph for a tag's icon tile, e.g. "dp", "Gr", "NT". */
export function tagGlyph(tag: string): string {
  const words = tag.split(/\s+/)
  if (tag.length <= 3) return tag
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase()
  return tag[0].toUpperCase() + tag[1]
}

export const go = (path: string) => {
  window.location.hash = path
}
