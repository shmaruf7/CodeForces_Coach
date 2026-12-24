import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { fetchReport, fetchRoadmap, fetchSolved } from '../api'
import { Meter } from '../components/Blocks'
import { Choice } from '../components/Coach'
import { getAnswers, getRoadmap, saveRoadmap, setLastHandle, usePractice } from '../storage'
import type { Goal, Report, Roadmap, RoadmapBlock } from '../types'

const MONTHS = [2, 4, 6, 12].map((m) => ({ key: m, label: m === 12 ? '1 year' : `${m} months` }))
const FOCUS: { key: Goal; label: string }[] = [
  { key: 'rank', label: 'Weak topics that matter most for the next rank' },
  { key: 'strong', label: 'Build on my strong topics' },
]
const HOURS = [3, 6, 10, 15, 20].map((h) => ({ key: h, label: `${h} hours` }))
const percent = (n: number) => `${Math.round(n * 100)}%`

export function RoadmapPage({ handle }: { handle: string }) {
  const [plan, setPlan] = useState<Roadmap | null>(() => getRoadmap(handle))
  const save = (r: Roadmap | null) => {
    saveRoadmap(handle, r)
    setPlan(r)
    window.scrollTo(0, 0)
  }
  return (
    <div className="container page-top roadmap">
      <p className="back"><a href={`#/u/${encodeURIComponent(handle)}`}>Back to {handle}'s dashboard</a></p>
      {plan ? <Plan plan={plan} handle={handle} onNew={() => save(null)} /> : <Setup handle={handle} onReady={save} />}
    </div>
  )
}

function Setup({ handle, onReady }: { handle: string; onReady: (r: Roadmap) => void }) {
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [months, setMonths] = useState(4)
  const [goal, setGoal] = useState<Goal>(getAnswers(handle)?.goal === 'strong' ? 'strong' : 'rank')
  const [hours, setHours] = useState<number | null>(null)
  const [change, setChange] = useState(false)
  const [busy, setBusy] = useState(false)

  const read = useCallback(() => {
    setError(null)
    fetchReport(handle).then((r) => { setReport(r); setLastHandle(handle) }, (e: Error) => setError(e.message))
  }, [handle])
  useEffect(read, [read])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onReady(await fetchRoadmap(handle, months, goal, hours))
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  const askHours = report && (!report.habits.known || change)
  return (
    <>
      <h1 className="page-title">Plan your way to the next rank</h1>
      {error && (
        <p className="notice" role="alert">
          {error} {!report && <button className="link-button" onClick={read}>Try again</button>}
        </p>
      )}
      {!report && !error && <p className="muted roadmap-lede" role="status">Reading {handle}'s practice habits from Codeforces. This can take ten seconds.</p>}
      {report && (
        <form className="questions" onSubmit={submit}>
          <Choice legend="When do you want to get there?" options={MONTHS} value={months} onChange={(m) => m && setMonths(m)} />
          <Choice legend="What should the plan focus on?" options={FOCUS} value={goal} onChange={(g) => g && setGoal(g)} />
          {askHours ? (
            <Choice legend="How many hours a week can you practise?" options={HOURS} value={hours} onChange={setHours} />
          ) : (
            <p className="read-habit">
              You solve about {report.habits.solvesPerWeek} problems a week, in roughly {report.habits.hoursPerWeek} hours. The plan uses that pace.{' '}
              <button type="button" className="link-button" onClick={() => setChange(true)}>I can do a different amount</button>
            </p>
          )}
          <div className="question-actions">
            <button className="btn btn-primary" type="submit" disabled={busy || (!report.habits.known && !hours)}>
              {busy ? 'Building your roadmap' : 'Create my roadmap'}
            </button>
            {!report.habits.known && !hours && <span className="muted">Pick your hours first. Your handle shows too little recent practice to tell.</span>}
          </div>
        </form>
      )}
    </>
  )
}

function Plan({ plan, handle, onNew }: { plan: Roadmap; handle: string; onNew: () => void }) {
  const [solved, setSolved] = useState<Set<string>>(new Set())
  const [syncError, setSyncError] = useState(false)
  useEffect(() => {
    fetchSolved(handle).then((r) => setSolved(new Set(r.solved)), () => setSyncError(true))
  }, [handle])

  const week = Math.min(plan.weeks, Math.floor((Date.now() / 1000 - plan.createdAt) / (7 * 86400)) + 1)
  const all = plan.blocks.flatMap((b) => b.problems)
  const done = all.filter((p) => solved.has(p.key)).length
  const date = (w: number) =>
    new Date((plan.createdAt + (w - 1) * 7 * 86400) * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <>
      <header className="roadmap-head">
        <div>
          <h1 className="page-title">
            {plan.rating != null ? `${plan.rank} to ${plan.targetName}` : `Your way to ${plan.targetName}`}
          </h1>
          <p className="muted roadmap-lede">
            {plan.rating != null ? `From ${plan.rating} to ${plan.target}` : `Aiming at ${plan.target}`} by {date(plan.weeks + 1)}, with about{' '}
            {plan.problemsPerWeek} {plan.problemsPerWeek === 1 ? 'problem' : 'problems'} a week. You are in week {week} of {plan.weeks}.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={onNew}>Make a new plan</button>
      </header>

      {plan.demo && <p className="notice">This plan uses generated demo data, so its problem links are turned off.</p>}

      <div className="roadmap-top">
        <section className="panel">
          <h2>Your chances</h2>
          {plan.odds ? (
            <>
              <p className="odds-main"><strong>{percent(plan.odds.chance)}</strong> chance of touching {plan.target} within {plan.months} months at this pace</p>
              <ul className="odds">
                {plan.odds.byMonths.map((o) => (
                  <li key={o.months} className={o.months === plan.months ? 'is-active' : ''}>
                    <span>{o.months} months</span><Meter value={o.chance} /><span className="num">{percent(o.chance)}</span>
                  </li>
                ))}
              </ul>
              {plan.odds.whatIf.some((w) => w.chance > plan.odds!.chance) && (
                <ul className="what-if">
                  {plan.odds.whatIf.filter((w) => w.chance > plan.odds!.chance).map((w) => <li key={w.label}>{w.label}: <strong>{percent(w.chance)}</strong></li>)}
                </ul>
              )}
              <p className="muted">
                A model learned this from the public histories of other Codeforces users. It assumes your usual number of rated contests, about {plan.odds.contestsPerMonth} a month. It shows what happened to people like you, not a promise.
              </p>
            </>
          ) : (
            <p className="muted">Play at least six rated contests and make a new plan to see your chances. Before that, a rating moves too much to predict.</p>
          )}
        </section>
        <section className="panel">
          <h2>Every week</h2>
          <ol className="weekly">{plan.weekly.map((w) => <li key={w}>{w}</li>)}</ol>
          <p className="odds-main"><strong>{done}</strong> of {all.length} picked problems solved</p>
          {syncError && <p className="muted">Codeforces didn't answer, so solved problems aren't marked right now.</p>}
        </section>
      </div>

      <ol className="blocks">
        {plan.blocks.map((b) => (
          <Block key={b.fromWeek} b={b} solved={solved} now={week >= b.fromWeek && week <= b.toWeek} dates={`${date(b.fromWeek)} to ${date(b.toWeek + 1)}`} />
        ))}
      </ol>
    </>
  )
}

function Block({ b, solved, now, dates }: { b: RoadmapBlock; solved: Set<string>; now: boolean; dates: string }) {
  const { add, has } = usePractice()
  const done = b.problems.filter((p) => solved.has(p.key)).length
  const allSaved = b.problems.every((p) => has(p.key))
  return (
    <li>
      <details className="block" open={now}>
        <summary>
          <span className="block-weeks">{b.fromWeek === b.toWeek ? `Week ${b.fromWeek}` : `Weeks ${b.fromWeek}–${b.toWeek}`}<small>{dates}</small></span>
          <span className="block-topic">{b.topic}<small>{b.phase}{now && ', you are here'}</small></span>
          <span className="rating-badge">{b.low}–{b.high}</span>
          <span className="num block-done">{done}/{b.problems.length}</span>
        </summary>
        <div className="block-body">
          <p>{b.why} {b.tip}</p>
          <p className="muted">
            Solve {b.topicProblems} on this topic{b.mixedProblems > 0 && ` and ${b.mixedProblems} mixed or contest problems`}. Start with these:
          </p>
          {b.problems.length === 0 && <p className="empty">You've solved everything on this topic at this rating. Move on to the next block.</p>}
          <ul className="block-problems">
            {b.problems.map((p) => (
              <li key={p.key} className={solved.has(p.key) ? 'is-solved' : ''}>
                <span className="rating-badge">{p.rating}</span>
                {p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.name}</a> : <span>{p.name}</span>}
                <span className="muted">{solved.has(p.key) ? 'Solved' : p.chance != null ? `${percent(p.chance)} in a contest` : p.key}</span>
              </li>
            ))}
          </ul>
          {b.problems.length > 0 && (
            <button className="btn btn-secondary btn-sm" disabled={allSaved} onClick={() => [...b.problems].reverse().forEach(add)}>
              {allSaved ? 'Saved to your practice list' : 'Save these to my practice list'}
            </button>
          )}
        </div>
      </details>
    </li>
  )
}
