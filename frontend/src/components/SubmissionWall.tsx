// The hero picture: a wall of problem tiles, shaded like a solved/attempted grid.
// Deterministic, so it looks the same on every visit.
const COLS = 16
const ROWS = 15

function shade(i: number): number {
  // cheap integer hash -> 0..4
  let x = (i + 11) * 2654435761
  x = (x ^ (x >>> 15)) >>> 0
  const r = x % 100
  const row = Math.floor(i / COLS)
  const bias = row / ROWS // lower rows look more "solved"
  if (r < 18 - bias * 10) return 0
  if (r < 44) return 1
  if (r < 66 + bias * 12) return 2
  if (r < 88) return 3
  return 4
}

export function SubmissionWall() {
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => shade(i))
  return (
    <div className="wall" aria-hidden="true">
      {cells.map((s, i) => (
        <span key={i} className={`wall-cell s${s}`} />
      ))}
    </div>
  )
}
