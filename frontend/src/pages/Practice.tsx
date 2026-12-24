import { useState } from 'react'
import { fetchSolved } from '../api'
import { External } from '../components/Chrome'
import { getLastHandle, usePractice, type Status } from '../storage'

const FILTERS: { key: Status | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'To do' },
  { key: 'trying', label: 'Trying' },
  { key: 'solved', label: 'Solved' },
]
const STATUSES: { key: Status; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'trying', label: 'Trying' },
  { key: 'solved', label: 'Solved' },
]

export function Practice() {
  const { items, setStatus, remove, markSolved } = usePractice()
  const [filter, setFilter] = useState<Status | 'all'>('all')
  const [sync, setSync] = useState<{ state: 'idle' | 'busy' | 'done' | 'error'; text?: string }>({ state: 'idle' })
  const handle = getLastHandle()

  const shown = filter === 'all' ? items : items.filter((i) => i.status === filter)
  const count = (k: Status | 'all') => (k === 'all' ? items.length : items.filter((i) => i.status === k).length)

  const check = async () => {
    if (!handle) return
    setSync({ state: 'busy' })
    try {
      const { solved } = await fetchSolved(handle)
      const n = markSolved(new Set(solved))
      setSync({ state: 'done', text: n ? `Marked ${n} ${n === 1 ? 'problem' : 'problems'} as solved.` : 'No new solves found.' })
    } catch (e) {
      setSync({ state: 'error', text: (e as Error).message })
    }
  }

  return (
    <div className="container page-top practice">
      <header className="practice-head">
        <div>
          <h1 className="page-title">Practice list</h1>
          <p className="muted">Saved in this browser. Solve on Codeforces, then mark it here or let CF Coach check for you.</p>
        </div>
        {handle && items.length > 0 && (
          <div className="sync">
            <button className="btn btn-primary" onClick={check} disabled={sync.state === 'busy'}>
              {sync.state === 'busy' ? 'Checking Codeforces' : `Check solves for ${handle}`}
            </button>
            {sync.text && <p className={sync.state === 'error' ? 'sync-msg is-error' : 'sync-msg'} role="status">{sync.text}</p>}
          </div>
        )}
      </header>

      {items.length === 0 ? (
        <div className="empty-card">
          <h2>Your list is empty</h2>
          <p>Save problems from your dashboard and they'll show up here.</p>
          <a className="btn btn-primary" href={handle ? `#/u/${encodeURIComponent(handle)}` : '#/'}>
            {handle ? `Open ${handle}'s dashboard` : 'Analyse a handle'}
          </a>
        </div>
      ) : (
        <>
          <div className="segmented" role="tablist" aria-label="Filter by status">
            {FILTERS.map((f) => (
              <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}>
                {f.label} <span className="num">{count(f.key)}</span>
              </button>
            ))}
          </div>
          <ul className="practice-list">
            {shown.map((p) => (
              <li key={p.key} className={p.status === 'solved' ? 'is-solved' : ''}>
                <span className="rating-badge">{p.rating ?? '–'}</span>
                <div className="practice-text">
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noreferrer">{p.name} <External /></a>
                  ) : (
                    <span>{p.name}</span>
                  )}
                  <span className="upsolve-tags">{p.key}, {p.tags.slice(0, 3).join(', ')}</span>
                </div>
                <div className="segmented segmented-sm" role="group" aria-label={`Status of ${p.name}`}>
                  {STATUSES.map((s) => (
                    <button key={s.key} aria-pressed={p.status === s.key} onClick={() => setStatus(p.key, s.key)}>{s.label}</button>
                  ))}
                </div>
                <button className="link-button" onClick={() => remove(p.key)}>Remove</button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="empty">Nothing here yet.</p>}
        </>
      )}
    </div>
  )
}
