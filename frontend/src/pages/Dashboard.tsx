import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, fetchReport, type View } from '../api'
import { Panel, Pill, ProblemCard, StatCard, TagList, TagTable, UpsolveList } from '../components/Blocks'
import { Heatmap, RatingChart, VerdictDonut } from '../components/Charts'
import { HandleForm } from '../components/Chrome'
import { CoachPanel, GOALS, PlatformPanel, Questions } from '../components/Coach'
import { fmt, timeAgo } from '../format'
import { getAnswers, saveAnswers, setLastHandle, type Answers } from '../storage'
import type { CoachComment, Goal, Report } from '../types'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string; code: number }
  | { status: 'ready'; report: Report; busy: boolean }

export function Dashboard({ handle }: { handle: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [answers, setAnswers] = useState<Answers | null>(() => getAnswers(handle))
  const [asking, setAsking] = useState(answers === null)
  const [view, setView] = useState<View>({ focus: null, goal: answers?.goal ?? 'weak', page: 0, blocker: answers?.blocker ?? null })
  const latest = useRef(0)
  const { focus, goal } = view

  const load = useCallback(
    async (next: View, refresh = false) => {
      const ticket = ++latest.current
      setView(next)
      setState((s) => (s.status === 'ready' ? { ...s, busy: true } : { status: 'loading' }))
      try {
        const report = await fetchReport(handle, next, refresh)
        if (ticket !== latest.current) return // a newer click already asked for something else
        setState({ status: 'ready', report, busy: false })
        setLastHandle(handle)
      } catch (e) {
        if (ticket !== latest.current) return
        const err = e as ApiError
        setState({ status: 'error', message: err.message, code: err.status ?? 0 })
      }
    },
    [handle],
  )

  // App.tsx remounts this page for each handle, so the first view is always right.
  useEffect(() => {
    load(view)
  }, [load])

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const pick = (tag: string | null) => {
    load({ ...view, focus: tag, page: 0 })
    if (tag) scrollTo('practise-next')
  }

  const pickGoal = (g: Goal) => load({ ...view, goal: g, focus: null, page: 0 })

  const act = (a: NonNullable<CoachComment['action']>) => {
    if (a.tag) return pick(a.tag)
    if (a.goal) pickGoal(a.goal)
    scrollTo(a.scroll ?? 'practise-next')
  }

  const ask = () => {
    setAsking(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const answer = (a: Answers) => {
    saveAnswers(handle, a)
    setAnswers(a)
    setAsking(false)
    load({ focus: null, goal: a.goal, blocker: a.blocker, page: 0 })
  }

  if (state.status === 'loading') return <Loading handle={handle} />
  if (state.status === 'error') return <ErrorView handle={handle} message={state.message} onRetry={() => load(view)} />

  const { report: r, busy } = state
  const { profile: p, stats } = r
  const belowMax = p.rating != null && p.maxRating != null ? p.maxRating - p.rating : null
  const change = stats.solvedPrev30 ? Math.round(((stats.solvedLast30 - stats.solvedPrev30) / stats.solvedPrev30) * 100) : null
  const weakest = r.tags.slice(0, 9)

  return (
    <div className="container dash" aria-busy={busy}>
      <header className="dash-head">
        <div>
          <h1 className="dash-handle">{p.handle}</h1>
          <p className="dash-meta">
            {p.rank}
            {p.contests > 0 && <>, {p.contests} rated contests</>}
            <span className="sep" aria-hidden="true" />
            Updated {timeAgo(r.generatedAt)}
            <button className="link-button" onClick={() => load(view, true)} disabled={busy}>
              {busy ? 'Updating' : 'Refresh'}
            </button>
          </p>
        </div>
        <HandleForm key={handle} />
      </header>

      {r.demo && (
        <p className="notice">
          You're looking at generated demo data. The problems don't exist on Codeforces, so their links are turned off.
        </p>
      )}

      {asking && <Questions initial={answers} onSave={answer} onSkip={() => setAsking(false)} />}

      <CoachPanel coach={r.coach} habits={r.habits} handle={handle} onAct={act} onEdit={asking ? undefined : ask} answered={answers !== null} />

      <div className="stats">
        <StatCard
          label="Rating"
          value={fmt(p.rating)}
          pill={belowMax == null ? undefined : belowMax > 0 ? <Pill tone="bad">↓ {belowMax} from max</Pill> : <Pill tone="good">At max</Pill>}
          note={p.rating == null ? 'No rated contests yet' : undefined}
        />
        <StatCard label="Max rating" value={fmt(p.maxRating)} note={p.maxRank} />
        <StatCard
          label="Solved in 30 days"
          value={fmt(stats.solvedLast30)}
          pill={change == null ? undefined : <Pill tone={change >= 0 ? 'good' : 'bad'}>{change >= 0 ? '↑' : '↓'} {Math.abs(change)}%</Pill>}
          note={`${fmt(stats.solved)} solved in total`}
        />
        <StatCard
          label="Practice range"
          value={`${r.band.low}–${r.band.high}`}
          note={r.band.beginner ? 'Starter range until you have 20 solves' : 'Problem ratings to aim for'}
        />
      </div>

      <div className="dash-grid">
        <Panel title="Weakest tags" aside={<span className="muted">Select one to focus</span>} className="span-5">
          <TagList rows={weakest} focus={focus} onPick={pick} />
          <a className="panel-link" href="#all-tags" onClick={(e) => { e.preventDefault(); document.getElementById('all-tags')?.scrollIntoView({ behavior: 'smooth' }) }}>
            See all {r.tags.length} tags
          </a>
        </Panel>

        <section id="practise-next" className="panel span-7">
          <div className="panel-head">
            <h2>{focus ? `Practise ${focus} next` : GOALS.find((g) => g.key === goal)!.heading}</h2>
            <div className="panel-aside">
              {focus ? (
                <button className="btn btn-secondary btn-sm" onClick={() => pick(null)}>Show all topics</button>
              ) : (
                <span className="muted">{r.recommendations.length} problems, rated {r.recBand.low} to {r.recBand.high}</span>
              )}
            </div>
          </div>
          <div className="goal-buttons" role="group" aria-label="Kind of practice">
            {GOALS.map((g) => (
              <button key={g.key} className="btn btn-ghost btn-sm" aria-pressed={!focus && goal === g.key} onClick={() => pickGoal(g.key)}>
                {g.button}
              </button>
            ))}
          </div>
          {r.recommendations.length ? (
            <div className={`problems${busy ? ' is-busy' : ''}`}>
              {r.recommendations.map((pr) => <ProblemCard key={pr.key} p={pr} demo={r.demo} />)}
            </div>
          ) : (
            <p className="empty">
              {r.page > 0 ? 'Those were all the problems for this choice.' : 'No unsolved problems match this range and tag. Pick another tag or come back after your next contest.'}
            </p>
          )}
          <div className="more-row">
            {r.recommendations.length > 0 && view.page < 20 && (
              <button className="btn btn-secondary" disabled={busy} onClick={() => { load({ ...view, page: view.page + 1 }); scrollTo('practise-next') }}>
                Show different problems
              </button>
            )}
            {view.page > 0 && <button className="link-button" onClick={() => load({ ...view, page: 0 })}>Back to the first ones</button>}
          </div>
        </section>

        <Panel title="Rating history" className="span-8">
          <RatingChart points={r.ratingHistory} />
        </Panel>

        <Panel title="Verdicts" className="span-4">
          <VerdictDonut items={r.verdicts} />
        </Panel>

        <Panel title="Activity" className="span-12">
          <Heatmap days={r.activity} />
        </Panel>

        <PlatformPanel answers={answers} onAdd={ask} />

        <Panel id="upsolve" title="Tried, not solved yet" aside={<span className="muted">Easiest first</span>} className="span-4">
          <UpsolveList items={r.upsolve} />
        </Panel>

        <section id="all-tags" className="panel span-8">
          <div className="panel-head">
            <h2>All tags</h2>
            <div className="panel-aside"><span className="muted">Select a tag to focus</span></div>
          </div>
          <TagTable rows={r.tags} onPick={pick} />
        </section>
      </div>
    </div>
  )
}

function Loading({ handle }: { handle: string }) {
  return (
    <div className="container dash" aria-busy="true">
      <header className="dash-head">
        <div>
          <h1 className="dash-handle">{handle}</h1>
          <p className="dash-meta" role="status">Fetching submissions from Codeforces. The first analysis takes about ten seconds.</p>
        </div>
      </header>
      <div className="stats">
        {[0, 1, 2, 3].map((i) => <div key={i} className="stat skeleton" />)}
      </div>
      <div className="dash-grid">
        <div className="panel span-5 skeleton skeleton-tall" />
        <div className="panel span-7 skeleton skeleton-tall" />
      </div>
    </div>
  )
}

function ErrorView({ handle, message, onRetry }: { handle: string; message: string; onRetry: () => void }) {
  return (
    <div className="container page-top">
      <div className="error-card">
        <h1>We couldn't analyse {handle}</h1>
        <p>{message}</p>
        <div className="error-actions">
          <HandleForm initial={handle} />
          <button className="btn btn-secondary" onClick={onRetry}>Try again</button>
        </div>
        <p className="hint">Or look around with the <a href="#/u/demo">demo profile</a>.</p>
      </div>
    </div>
  )
}
