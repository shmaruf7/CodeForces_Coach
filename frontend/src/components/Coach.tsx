import { useEffect, useState, type FormEvent } from 'react'
import { fetchPlatform } from '../api'
import { fmt } from '../format'
import type { Answers } from '../storage'
import type { Blocker, CoachComment, Goal, Habits, PlatformProfile, Report } from '../types'
import { Panel } from './Blocks'
import { External } from './Chrome'

export const GOALS: { key: Goal; button: string; heading: string; answer: string }[] = [
  { key: 'weak', button: 'Fix weak points', heading: 'Practise your weak points', answer: 'Find and fix my weak points' },
  { key: 'strong', button: 'Build strengths', heading: 'Push your strengths', answer: 'Get even better at what I do well' },
  { key: 'rank', button: 'Reach next rank', heading: 'Climb to the next rank', answer: 'Reach the next rank' },
  { key: 'speed', button: 'Contest speed', heading: 'Train contest speed', answer: 'Be faster in contests' },
  { key: 'warmup', button: 'Easy warm-up', heading: 'Warm up', answer: 'Get back into practice' },
]

const BLOCKERS: { key: Blocker; label: string }[] = [
  { key: 'ideas', label: "I can't find the idea" },
  { key: 'bugs', label: 'Bugs and wrong answers' },
  { key: 'slow', label: 'I run out of time' },
  { key: 'topics', label: "I don't know the topic" },
  { key: 'habit', label: "I don't practise regularly" },
]

export function Choice<T extends string | number>({ legend, options, value, onChange, optional = false }: {
  legend: string
  options: { key: T; label: string }[]
  value: T | null
  onChange: (v: T | null) => void
  optional?: boolean
}) {
  return (
    <fieldset className="choice">
      <legend>{legend}{optional && <span className="muted"> Optional</span>}</legend>
      <div className="choice-options">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            className="choice-option"
            aria-pressed={value === o.key}
            onClick={() => onChange(optional && value === o.key ? null : o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Questions({ initial, onSave, onSkip }: { initial: Answers | null; onSave: (a: Answers) => void; onSkip: () => void }) {
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'weak')
  const [blocker, setBlocker] = useState<Blocker | null>(initial?.blocker ?? null)
  const [codechef, setCodechef] = useState(initial?.codechef ?? '')
  const [atcoder, setAtcoder] = useState(initial?.atcoder ?? '')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave({ goal, blocker, codechef: codechef.trim(), atcoder: atcoder.trim() })
  }

  return (
    <form className="questions" onSubmit={submit}>
      <h2>What do you want from your practice?</h2>
      <p className="muted">Your answers shape the comments and the problems below. They stay in this browser.</p>
      <Choice
        legend="What matters most right now?"
        options={GOALS.map((g) => ({ key: g.key, label: g.answer }))}
        value={goal}
        onChange={(g) => g && setGoal(g)}
      />
      <Choice legend="What usually stops you?" options={BLOCKERS} value={blocker} onChange={setBlocker} optional />
      <fieldset className="choice">
        <legend>Do you also compete elsewhere?<span className="muted"> Optional</span></legend>
        <div className="other-handles">
          <label>CodeChef handle<input className="input" value={codechef} onChange={(e) => setCodechef(e.target.value)} maxLength={30} autoComplete="off" spellCheck={false} /></label>
          <label>AtCoder handle<input className="input" value={atcoder} onChange={(e) => setAtcoder(e.target.value)} maxLength={30} autoComplete="off" spellCheck={false} /></label>
        </div>
      </fieldset>
      <div className="question-actions">
        <button className="btn btn-primary" type="submit">Coach me on this</button>
        <button className="link-button" type="button" onClick={onSkip}>{initial ? 'Cancel' : 'Skip for now'}</button>
      </div>
    </form>
  )
}

export function CoachPanel({ coach, habits, handle, onAct, onEdit, answered }: {
  answered: boolean
  coach: Report['coach']
  habits: Habits
  handle: string
  onAct: (a: NonNullable<CoachComment['action']>) => void
  onEdit?: () => void
}) {
  return (
    <section className="coach">
      <div className="coach-head">
        <div>
          <h2>{coach.headline}</h2>
          {habits.known && (
            <p>
              Lately you solve about {habits.solvesPerWeek} problems a week, in roughly {habits.hoursPerWeek} hours of practice.
            </p>
          )}
        </div>
        <div className="coach-buttons">
          <a className="btn btn-light" href={`#/u/${encodeURIComponent(handle)}/roadmap`}>Create my roadmap</a>
          {onEdit && <button className="btn btn-dark" onClick={onEdit}>{answered ? 'Change my answers' : 'Tell me your goal'}</button>}
        </div>
      </div>
      <ul className="comments">
        {coach.comments.map((c) => (
          <li key={c.title} className={`comment comment-${c.tone}`}>
            <h3>{c.title}</h3>
            <p>{c.body}</p>
            {c.action && (
              <button className="btn btn-secondary btn-sm" onClick={() => onAct(c.action!)}>{c.action.label}</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

type Loaded = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: PlatformProfile }

function PlatformCard({ site, name, handle }: { site: 'codechef' | 'atcoder'; name: string; handle: string }) {
  const [res, setRes] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let current = true
    setRes({ state: 'loading' })
    fetchPlatform(site, handle).then(
      (data) => current && setRes({ state: 'ready', data }),
      (e: Error) => current && setRes({ state: 'error', message: e.message }),
    )
    return () => { current = false }
  }, [site, handle])

  if (res.state === 'loading') return <div className="platform"><h3>{name}</h3><p className="muted" role="status">Reading {handle}'s profile.</p></div>
  if (res.state === 'error') return <div className="platform"><h3>{name}</h3><p className="muted">{res.message}</p></div>
  const d = res.data
  return (
    <div className="platform">
      <h3><a href={d.url} target="_blank" rel="noreferrer">{name}: {d.handle} <External /></a></h3>
      <dl>
        <div><dt>Rating</dt><dd>{fmt(d.rating)}{d.badge && <small> {d.badge}</small>}</dd></div>
        <div><dt>Best</dt><dd>{fmt(d.maxRating)}</dd></div>
        <div><dt>Solved</dt><dd>{fmt(d.solved)}</dd></div>
        <div><dt>Contests</dt><dd>{fmt(d.contests)}</dd></div>
      </dl>
      <p>{d.comment}</p>
    </div>
  )
}

export function PlatformPanel({ answers, onAdd }: { answers: Answers | null; onAdd: () => void }) {
  const { codechef, atcoder } = answers ?? { codechef: '', atcoder: '' }
  return (
    <Panel title="Other sites" className="span-12" aside={<button className="link-button" onClick={onAdd}>{codechef || atcoder ? 'Change handles' : 'Add a handle'}</button>}>
      {codechef || atcoder ? (
        <>
          <div className="platforms">
            {codechef && <PlatformCard site="codechef" name="CodeChef" handle={codechef} />}
            {atcoder && <PlatformCard site="atcoder" name="AtCoder" handle={atcoder} />}
          </div>
          <p className="muted platform-note">Each site rates on its own scale. Topic scores and recommendations use Codeforces only, because these sites don't share solved topics.</p>
        </>
      ) : (
        <p className="empty">Add your CodeChef or AtCoder handle to see those ratings here too.</p>
      )}
    </Panel>
  )
}
