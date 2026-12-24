const STEPS = [
  {
    title: 'Read your submissions',
    body: 'CF Coach downloads your public submissions and rating history. A problem counts as solved once it has an Accepted verdict. Gym problems are left out.',
  },
  {
    title: 'Score every common tag',
    body: 'Each tag gets a weakness score from 0 to 1. It rises when you fail the tag often, when your solved problems in it sit well below your rating, and when you solve it less often than it appears on Codeforces.',
  },
  {
    title: 'Set your practice range',
    body: 'Your range starts 100 above your level and spans 200 points. Your level is the higher of your current rating and the average rating of your last 30 solves.',
  },
  {
    title: 'Rank unsolved problems',
    body: 'Problems in that range that carry your weakest tags score highest. Widely solved and recent problems get a small boost, and no tag fills more than three of the ten spots.',
  },
  {
    title: 'Follow your goal',
    body: 'Your goal changes the choice. Strengths go 100 points higher, contest speed goes 200 lower, and a warm-up goes 400 lower. The next-rank goal picks weak tags that are also common at your level.',
  },
  {
    title: 'Estimate your roadmap',
    body: 'Each block takes a topic that is weak for you and common near your target. The chance of getting there comes from a model trained on other users\' public rating histories. It knows your rating, trend, contests and weekly solves. It describes what happened to similar people and cannot promise a result.',
  },
]

export function MethodSteps() {
  return (
    <div className="method">
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <span className="step-num">{i + 1}</span>
            <div>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <figure className="formula">
        <figcaption>Weakness score for one tag</figcaption>
        <p>
          <span>0.40 × how often you fail it</span>
          <span>+ 0.35 × how far your solves sit below your rating</span>
          <span>+ 0.25 × how much you avoid it</span>
        </p>
      </figure>
    </div>
  )
}

const FAQ = [
  {
    q: 'Do I need an account?',
    a: 'No. CF Coach only reads public Codeforces data, so a handle is enough. Nothing asks for your Codeforces password.',
  },
  {
    q: 'How fresh is the data?',
    a: 'Your profile is cached for 10 minutes and the problemset for a day. Use Refresh on your dashboard after a contest to fetch new submissions.',
  },
  {
    q: 'Why is the first load slow?',
    a: 'Codeforces allows about one API request every two seconds, and a full analysis needs four. Later visits come from the cache and load at once.',
  },
  {
    q: 'Where is my practice list stored?',
    a: 'In your browser, together with your answers and your roadmap. It never leaves your device, so clearing site data or switching browsers starts a fresh list.',
  },
  {
    q: 'What does the contest chance on a problem mean?',
    a: 'Codeforces rates a problem so that people with that same rating solve it half of the time during a contest. The chance applies that rule to your rating. With more time in practice, yours is higher.',
  },
  {
    q: 'Why do CodeChef and AtCoder not change my topics?',
    a: 'Neither site shares which topics you solved, so CF Coach only shows your rating, contests and solve count from there. CodeChef numbers are read from the public profile page and can go missing if that page changes.',
  },
  {
    q: 'Can my ICPC team use it?',
    a: 'Yes. Each teammate analyses their own handle. Put the weakest-tag lists side by side to see which tags nobody on the team covers.',
  },
]

export function Faq() {
  return (
    <div className="faq">
      {FAQ.map((f) => (
        <details key={f.q}>
          <summary>
            {f.q}
            <span className="plus" aria-hidden="true" />
          </summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  )
}
