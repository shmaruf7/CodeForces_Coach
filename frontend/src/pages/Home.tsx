import { HandleForm } from '../components/Chrome'
import { Faq, MethodSteps } from '../components/Method'
import { SubmissionWall } from '../components/SubmissionWall'
import { Meter, Pill } from '../components/Blocks'
import { getLastHandle } from '../storage'

const SAMPLE_TAGS = [
  { tag: 'trees', detail: '4 of 14 solved', w: 0.76 },
  { tag: 'dp', detail: '8 of 40 solved', w: 0.74 },
  { tag: 'graphs', detail: '4 of 15 solved', w: 0.72 },
  { tag: 'implementation', detail: '68 of 121 solved', w: 0.38 },
]

export function Home() {
  const last = getLastHandle()
  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <h1>Practise the problems you keep skipping</h1>
          <p className="lede">
            CF Coach reads your Codeforces submissions, finds the tags you fail or avoid, and picks unsolved problems just
            above your current level.
          </p>
          <HandleForm size="lg" />
          <p className="hint">
            No account needed. Try the <a href="#/u/demo">demo profile</a>
            {last && last !== 'demo' && (
              <>
                {' '}or go back to <a href={`#/u/${encodeURIComponent(last)}`}>{last}</a>
              </>
            )}
            .
          </p>
        </div>

        <div className="hero-visual">
          <SubmissionWall />
          <div className="hero-card">
            <div className="hero-card-head">
              <div>
                <h2>Tag profile</h2>
                <p>Sample handle</p>
              </div>
              <Pill tone="plain">Pupil</Pill>
            </div>
            <ul>
              {SAMPLE_TAGS.map((t) => (
                <li key={t.tag}>
                  <span className="hc-name">{t.tag}</span>
                  <span className="hc-detail">{t.detail}</span>
                  <Meter value={t.w} />
                  <span className="num">{t.w.toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <p className="hero-card-foot">Next: 10 problems rated 1400 to 1600</p>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Less guessing about what to solve next</h2>
          <p>Three things CF Coach does with your public Codeforces data.</p>
        </div>
        <div className="features">
          <article className="feature">
            <div className="feature-stage">
              <div className="mini-row"><span className="tile">dp</span><span><b>dp</b><small>8 of 40 solved</small></span></div>
              <div className="mini-row"><span className="tile">Gr</span><span><b>graphs</b><small>4 of 15 solved</small></span></div>
              <div className="mini-row"><span className="tile">NT</span><span><b>number theory</b><small>9 of 29 solved</small></span></div>
            </div>
            <h3>See the tags you avoid</h3>
            <p>Every common tag gets a score, so the topics you quietly skip stop hiding behind a decent rating.</p>
          </article>
          <article className="feature">
            <div className="feature-stage">
              <div className="mini-problem">
                <div className="mini-problem-head"><b>Sample problem</b><span className="rating-badge">1500</span></div>
                <div className="chips"><span className="chip chip-focus">dp</span><span className="chip">trees</span></div>
                <p>You've solved 8 of 40 dp problems; your hardest solve is rated 1300.</p>
              </div>
            </div>
            <h3>Get problems at your level</h3>
            <p>Ten unsolved problems, 100 to 300 points above where you are, each with the reason it was picked.</p>
          </article>
          <article className="feature">
            <div className="feature-stage feature-stage-stack">
              <div className="mini-stat"><small>Solved in 30 days</small><span><b>29</b><Pill tone="good">↑ 71%</Pill></span></div>
              <div className="mini-stat"><small>Rating</small><span><b>1,343</b><Pill tone="bad">↓ 85</Pill></span></div>
            </div>
            <h3>Track what changes</h3>
            <p>Rating, activity and verdicts in one place, plus a practice list you tick off as you solve.</p>
          </article>
        </div>
      </section>

      <section className="section container" id="method">
        <div className="section-head section-head-left">
          <h2>How the weakness score works</h2>
          <p>No black box. Every number on your dashboard comes from these steps.</p>
        </div>
        <MethodSteps />
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>Questions, answered</h2>
        </div>
        <Faq />
      </section>

      <section className="container">
        <div className="closing">
          <h2>See your own tag profile</h2>
          <p>Enter your handle. The first analysis takes about ten seconds.</p>
          <HandleForm />
        </div>
      </section>
    </>
  )
}

export function MethodPage() {
  return (
    <>
      <section className="section container page-top">
        <div className="section-head section-head-left">
          <h1 className="page-title">How the weakness score works</h1>
          <p>No black box. Every number on your dashboard comes from these steps.</p>
        </div>
        <MethodSteps />
      </section>
      <section className="section container">
        <div className="section-head section-head-left">
          <h2>Questions, answered</h2>
        </div>
        <Faq />
      </section>
    </>
  )
}
