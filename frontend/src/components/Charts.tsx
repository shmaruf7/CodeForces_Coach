import { useMemo, useRef, useState, type MouseEvent } from 'react'
import { fmt, monthYear } from '../format'
import type { RatingPoint } from '../types'

const RANK_FLOORS: [number, string][] = [
  [0, 'Newbie'],
  [1200, 'Pupil'],
  [1400, 'Specialist'],
  [1600, 'Expert'],
  [1900, 'Candidate master'],
  [2100, 'Master'],
  [2300, 'International master'],
  [2400, 'Grandmaster'],
  [2600, 'International grandmaster'],
  [3000, 'Legendary grandmaster'],
  [5000, ''],
]

/* ---------- Rating history ---------- */

export function RatingChart({ points }: { points: RatingPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const W = 640, H = 320, L = 48, R = 16, T = 16, B = 30
  const geom = useMemo(() => {
    if (points.length < 2) return null
    const ratings = points.map((p) => p.rating)
    const lo = Math.floor((Math.min(...ratings) - 80) / 100) * 100
    const hi = Math.ceil((Math.max(...ratings) + 80) / 100) * 100
    const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R)
    const y = (r: number) => T + (1 - (r - lo) / (hi - lo)) * (H - T - B)
    const step = hi - lo > 800 ? 200 : 100
    const ticks: number[] = []
    for (let v = lo; v <= hi; v += step) ticks.push(v)
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.rating).toFixed(1)}`).join('')
    const area = `${line}L${x(points.length - 1)} ${H - B}L${x(0)} ${H - B}Z`
    const bands = RANK_FLOORS.slice(0, -1)
      .map(([floor, name], i) => {
        const top = Math.min(RANK_FLOORS[i + 1][0], hi)
        const bottom = Math.max(floor, lo)
        return top > bottom ? { name, y1: y(top), y2: y(bottom), i } : null
      })
      .filter(Boolean) as { name: string; y1: number; y2: number; i: number }[]
    return { x, y, ticks, line, area, bands }
  }, [points])

  if (!geom) {
    return <p className="empty">Play two rated contests to see your rating line.</p>
  }

  const onMove = (e: MouseEvent<SVGRectElement>) => {
    const box = svgRef.current!.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    const i = Math.round(((px - L) / (W - L - R)) * (points.length - 1))
    setHover(Math.max(0, Math.min(points.length - 1, i)))
  }

  const h = hover != null ? points[hover] : null
  const last = points[points.length - 1]

  return (
    <svg ref={svgRef} className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rating history, now ${last.rating}`}>
      {geom.bands.map((b) => (
        <g key={b.name}>
          <rect x={L} y={b.y1} width={W - L - R} height={b.y2 - b.y1} fill={b.i % 2 ? 'var(--band-b)' : 'var(--band-a)'} />
          {b.y2 - b.y1 > 18 && (
            <text x={W - R - 8} y={b.y1 + 15} textAnchor="end" className="chart-band-label">{b.name}</text>
          )}
        </g>
      ))}
      {geom.ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={geom.y(t)} y2={geom.y(t)} stroke="var(--grid)" />
          <text x={L - 8} y={geom.y(t) + 4} textAnchor="end" className="chart-tick">{t}</text>
        </g>
      ))}
      <path d={geom.area} fill="var(--ink)" fillOpacity="0.05" />
      <path d={geom.line} fill="none" stroke="var(--chart-ink)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={geom.x(points.length - 1)} cy={geom.y(last.rating)} r="4" fill="var(--chart-ink)" />
      <text x={L} y={H - 8} className="chart-tick">{monthYear(points[0].time)}</text>
      <text x={W - R} y={H - 8} textAnchor="end" className="chart-tick">{monthYear(last.time)}</text>

      {h && hover != null && (
        <g pointerEvents="none">
          <line x1={geom.x(hover)} x2={geom.x(hover)} y1={T} y2={H - B} stroke="var(--chart-ink)" strokeDasharray="3 3" />
          <circle cx={geom.x(hover)} cy={geom.y(h.rating)} r="5" fill="var(--card)" stroke="var(--chart-ink)" strokeWidth="2" />
          {(() => {
            const bw = 220, bx = Math.min(Math.max(geom.x(hover) - bw / 2, L), W - R - bw)
            const by = geom.y(h.rating) > T + 70 ? geom.y(h.rating) - 62 : geom.y(h.rating) + 14
            const name = h.contest.length > 34 ? h.contest.slice(0, 33) + '…' : h.contest
            return (
              <g>
                <rect x={bx} y={by} width={bw} height="48" rx="6" fill="var(--card)" stroke="var(--line)" />
                <text x={bx + 12} y={by + 20} className="chart-tip-title">{name}</text>
                <text x={bx + 12} y={by + 38} className="chart-tip">
                  {h.rating} ({h.delta >= 0 ? '+' : ''}{h.delta})
                </text>
              </g>
            )
          })()}
        </g>
      )}
      <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" onMouseMove={onMove} onMouseLeave={() => setHover(null)} />
    </svg>
  )
}

/* ---------- Verdict donut ---------- */

const DONUT_SHADES = ['var(--chart-ink)', '#77726a', '#a19c91', '#c4bfb4', '#dbd7cc']

export function VerdictDonut({ items }: { items: { label: string; count: number }[] }) {
  const total = items.reduce((s, i) => s + i.count, 0)
  const r = 64, c = 2 * Math.PI * r, gap = total ? 3 : 0
  let offset = 0
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 180 180" className="donut" role="img" aria-label={`${total} submissions by verdict`}>
        <circle cx="90" cy="90" r={r} fill="none" stroke="var(--panel)" strokeWidth="18" />
        {items.map((it, i) => {
          const len = total ? (it.count / total) * c : 0
          const seg = Math.max(0, len - gap)
          const el = (
            <circle
              key={it.label}
              cx="90" cy="90" r={r} fill="none"
              stroke={DONUT_SHADES[i % DONUT_SHADES.length]}
              strokeWidth="18"
              strokeDasharray={`${seg} ${c - seg}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 90 90)"
            />
          )
          offset += len
          return el
        })}
        <text x="90" y="92" textAnchor="middle" className="donut-total">{fmt(total)}</text>
        <text x="90" y="112" textAnchor="middle" className="donut-caption">submissions</text>
      </svg>
      <ul className="legend">
        {items.map((it, i) => (
          <li key={it.label}>
            <span className="swatch" style={{ background: DONUT_SHADES[i % DONUT_SHADES.length] }} />
            <span>{it.label}</span>
            <span className="num">{fmt(it.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- Activity heatmap ---------- */

function level(n: number) {
  if (n === 0) return 0
  if (n === 1) return 1
  if (n <= 3) return 2
  if (n <= 5) return 3
  return 4
}

export function Heatmap({ days }: { days: { date: string; count: number }[] }) {
  const { cells, weeks, months, total, streak, best } = useMemo(() => {
    const first = new Date(days[0].date + 'T00:00:00Z')
    const pad = first.getUTCDay() // weeks start on Sunday
    const cells = days.map((d, i) => ({ ...d, col: Math.floor((i + pad) / 7), row: (i + pad) % 7 }))
    const weeks = Math.ceil((days.length + pad) / 7)
    const months: { label: string; col: number }[] = []
    let lastMonth = -1
    for (const c of cells) {
      const d = new Date(c.date + 'T00:00:00Z')
      if (d.getUTCDate() <= 7 && d.getUTCMonth() !== lastMonth && c.row === 0) {
        months.push({ label: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }), col: c.col })
        lastMonth = d.getUTCMonth()
      }
    }
    const total = days.reduce((s, d) => s + d.count, 0)
    let run = 0, best = 0
    for (const d of days) {
      run = d.count ? run + 1 : 0
      best = Math.max(best, run)
    }
    let streak = 0
    for (let i = days.length - 1; i >= 0 && days[i].count; i--) streak++
    return { cells, weeks, months, total, streak, best }
  }, [days])

  const S = 13, G = 3, top = 20, left = 28
  const W = left + weeks * (S + G), H = top + 7 * (S + G)
  return (
    <div>
      <div className="heatmap-scroll">
        <svg className="heatmap" viewBox={`0 0 ${W} ${H}`} style={{ minWidth: 640 }} role="img" aria-label={`${total} problems solved in the last year`}>
          {months.map((m) => (
            <text key={m.label + m.col} x={left + m.col * (S + G)} y={12} className="chart-tick">{m.label}</text>
          ))}
          {['Mon', 'Wed', 'Fri'].map((d, i) => (
            <text key={d} x={0} y={top + (1 + i * 2) * (S + G) + 10} className="chart-tick">{d}</text>
          ))}
          {cells.map((c) => (
            <rect
              key={c.date}
              x={left + c.col * (S + G)}
              y={top + c.row * (S + G)}
              width={S} height={S} rx="2.5"
              className={`heat l${level(c.count)}`}
            >
              <title>{`${c.count} solved on ${c.date}`}</title>
            </rect>
          ))}
        </svg>
      </div>
      <div className="heatmap-foot">
        <p>
          <strong>{fmt(total)}</strong> problems solved in the last year. Current streak {streak} {streak === 1 ? 'day' : 'days'}, longest {best}.
        </p>
        <div className="heat-legend" aria-hidden="true">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat l${l}`} />)}
          <span>More</span>
        </div>
      </div>
    </div>
  )
}
