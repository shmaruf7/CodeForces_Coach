import { useMemo, useState, type ReactNode } from 'react'
import { fmt, pct, tagGlyph } from '../format'
import { usePractice } from '../storage'
import type { Problem, TagRow } from '../types'
import { Chevron, External } from './Chrome'

export function Panel({ id, title, aside, children, className = '' }: { id?: string; title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`panel ${className}`}>
      <div className="panel-head">
        <h2>{title}</h2>
        {aside && <div className="panel-aside">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

export function Pill({ tone, children }: { tone: 'good' | 'bad' | 'plain'; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export function StatCard({ label, value, note, pill }: { label: string; value: ReactNode; note?: ReactNode; pill?: ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {pill}
      </div>
      <div className="stat-value">{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  )
}

export function Meter({ value }: { value: number }) {
  return (
    <span className="meter" aria-hidden="true">
      <span style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
  )
}

export function TagList({ rows, focus, onPick }: { rows: TagRow[]; focus: string | null; onPick: (tag: string | null) => void }) {
  return (
    <ul className="tag-list">
      {rows.map((r) => {
        const active = focus === r.tag
        const detail =
          r.attempted === 0
            ? 'Never tried'
            : `${r.solved} of ${r.attempted} solved${r.maxSolvedRating ? `, hardest ${r.maxSolvedRating}` : ''}`
        return (
          <li key={r.tag}>
            <button className={`tag-row${active ? ' is-active' : ''}`} onClick={() => onPick(active ? null : r.tag)} aria-pressed={active}>
              <span className="tile">{tagGlyph(r.tag)}</span>
              <span className="tag-row-text">
                <span className="tag-row-name">{r.tag}</span>
                <span className="tag-row-detail">{detail}</span>
              </span>
              <span className="tag-row-score">
                <Meter value={r.weakness} />
                <span className="num">{r.weakness.toFixed(2)}</span>
              </span>
              <Chevron />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function ProblemCard({ p, demo }: { p: Problem; demo: boolean }) {
  const { add, has } = usePractice()
  const saved = has(p.key)
  return (
    <article className="problem">
      <div className="problem-head">
        <div>
          <span className="problem-id">{p.key}</span>
          <h3 className="problem-name">{p.name}</h3>
        </div>
        <span className="rating-badge">{p.rating ?? '–'}</span>
      </div>
      <ul className="chips" aria-label="Tags">
        {p.tags.map((t) => (
          <li key={t} className={t === p.focusTag ? 'chip chip-focus' : 'chip'}>{t}</li>
        ))}
      </ul>
      {p.reason && <p className="problem-reason">{p.reason}</p>}
      {p.chance != null && (
        <p className="chance" title="Codeforces sets a problem's rating so that people with that rating solve it half of the time in a contest">
          <Meter value={p.chance} /> {Math.round(p.chance * 100)}% chance in a contest at your rating
        </p>
      )}
      <div className="problem-actions">
        {p.url ? (
          <a className="btn btn-secondary btn-sm" href={p.url} target="_blank" rel="noreferrer">
            Open on Codeforces <External />
          </a>
        ) : (
          <button className="btn btn-secondary btn-sm" disabled title="Demo problems don't exist on Codeforces">
            Open on Codeforces
          </button>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => add(p)} disabled={saved}>
          {saved ? 'Saved' : 'Save'}
        </button>
        {p.attempted && !demo && <span className="tried-note">You tried this before</span>}
      </div>
    </article>
  )
}

export function UpsolveList({ items }: { items: Problem[] }) {
  const { add, has } = usePractice()
  if (!items.length) return <p className="empty">Nothing left open. Every problem you tried has an Accepted verdict.</p>
  return (
    <ul className="upsolve">
      {items.map((p) => (
        <li key={p.key}>
          <span className="rating-badge">{p.rating ?? '–'}</span>
          <span className="upsolve-text">
            {p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.name}</a> : <span>{p.name}</span>}
            <span className="upsolve-tags">{p.tags.slice(0, 3).join(', ') || 'no tags'}</span>
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => add(p)} disabled={has(p.key)}>
            {has(p.key) ? 'Saved' : 'Save'}
          </button>
        </li>
      ))}
    </ul>
  )
}

type SortKey = 'tag' | 'attempted' | 'solved' | 'successRate' | 'avgSolvedRating' | 'weakness'
const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'tag', label: 'Tag', numeric: false },
  { key: 'attempted', label: 'Tried', numeric: true },
  { key: 'solved', label: 'Solved', numeric: true },
  { key: 'successRate', label: 'Success', numeric: true },
  { key: 'avgSolvedRating', label: 'Avg rating', numeric: true },
  { key: 'weakness', label: 'Weakness', numeric: true },
]

export function TagTable({ rows, onPick }: { rows: TagRow[]; onPick: (tag: string) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'weakness', desc: true })
  const sorted = useMemo(() => {
    const val = (r: TagRow) => r[sort.key] ?? -1
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b)
      const cmp = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)
      return sort.desc ? -cmp : cmp
    })
  }, [rows, sort])

  return (
    <div className="table-scroll">
      <table className="tag-table">
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} className={c.numeric ? 'num' : ''} aria-sort={sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
                <button onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : c.numeric }))}>
                  {c.label}
                  <span className="sort-mark">{sort.key === c.key ? (sort.desc ? '↓' : '↑') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.tag}>
              <td>
                <button className="link-button" onClick={() => onPick(r.tag)}>{r.tag}</button>
              </td>
              <td className="num">{fmt(r.attempted)}</td>
              <td className="num">{fmt(r.solved)}</td>
              <td className="num">{pct(r.successRate)}</td>
              <td className="num">{fmt(r.avgSolvedRating)}</td>
              <td className="num">
                <span className="weak-cell">
                  <Meter value={r.weakness} />
                  {r.weakness.toFixed(2)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
