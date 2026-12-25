# CF Coach

**Practise the problems you keep skipping.**

CF Coach is a personal practice coach for competitive programmers. Enter a Codeforces handle and it finds the topics you fail or avoid, picks unsolved problems at the right difficulty, and builds a dated roadmap to your next rank.

**[Open the live site](https://codeforces-coach-t0nb.onrender.com/)** · [Try the demo profile](https://codeforces-coach-t0nb.onrender.com/#/u/demo) · [API docs](https://codeforces-coach-t0nb.onrender.com/docs)

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

> The site runs on a free server that sleeps when nobody is using it. The first visit can take up to a minute to load.

![CF Coach home page](docs/home.png)

## Contents

- [Motivation](#motivation)
- [Features](#features)
- [How it works](#how-it-works)
- [The roadmap model](#the-roadmap-model)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [API reference](#api-reference)
- [Deployment](#deployment)
- [Limitations](#limitations)
- [Future work](#future-work)
- [Contributing](#contributing)
- [License](#license)

## Motivation

Codeforces has thousands of problems, and the hard part of practice is often deciding which one to solve next. It is easy to keep solving the topics you already like. Your solve count goes up, while the topics you avoid stay weak and cost you points in contests.

Your submission history already shows this pattern: what you fail, what you skip, and how hard your solved problems really are. CF Coach reads that history and answers three questions:

1. **Where am I weak?** Every common topic gets a score, including the ones you have never tried.
2. **What should I solve next?** You get ten problems at a time, each with the reason it was picked.
3. **How do I reach the next rank?** You get a week-by-week plan and an honest estimate of your chances.

The scoring rules are open, so you can check where the advice comes from.

## Features

| Feature | What you get |
| --- | --- |
| **Weakness analysis** | A score from 0 to 1 for every common Codeforces tag. Select a tag to practise only that topic. |
| **Problem recommendations** | Ten unsolved problems matched to your goal: fix weak points, build strengths, reach the next rank, train contest speed or warm up. You can ask for a different set. |
| **Coach's comments** | Remarks on your rating trend, practice rhythm, difficulty, topics and accuracy. Most have a button that opens matching problems. |
| **Goal questions** | Two short questions about what you want and what usually stops you. Your answers shape the comments and the problems. |
| **Roadmap** | A plan for 2, 4, 6 or 12 months, split into dated topic blocks with real problems. Your weekly pace is read from your handle when there is enough recent practice. |
| **Chance of reaching the next rank** | An estimate from a trained model, with "what if" options such as solving more problems each week. |
| **Progress charts** | Rating history, verdict breakdown, a one-year activity heatmap, and the problems you tried but never solved. |
| **Practice list** | Save problems and mark them To do, Trying or Solved. CF Coach can check Codeforces and mark the solved ones for you. |
| **CodeChef and AtCoder** | Add those handles to see your rating, best rating, solve count and recent form beside your Codeforces report. |

You don't need an account. Your answers, roadmap and practice list are stored in your own browser.

![CF Coach dashboard with the demo profile](docs/dashboard.png)

## How it works

```mermaid
flowchart LR
    A[Codeforces handle] --> B[Submissions and<br/>rating history]
    B --> C[Score every tag]
    C --> D[Set practice range]
    D --> E[Recommend problems]
    C --> F[Coach's comments]
    C --> G[Roadmap and chances]
```

### 1. Score every tag

```
weakness = 0.40 × how often you fail it
         + 0.35 × how far your solves sit below your rating
         + 0.25 × how much you avoid it
```

"Avoid" compares your share of solves in a tag with that tag's share of all Codeforces problems. Tags on fewer than 2% of problems are left out.

### 2. Set your practice range

Your level is the higher of your current rating and the average rating of your last 30 solves. The range starts 100 points above that level and spans 200 points. With fewer than 20 solves, it is 800 to 1000. Some goals move the range: strengths go higher, while contest speed and warm-up go lower.

### 3. Rank the problems

Unsolved problems in the range score higher when they carry the tags your goal needs. Widely solved and recent problems get a small boost. No tag fills more than three of the ten places, unless you chose to focus on one.

The code is in [`analysis.py`](backend/app/analysis.py) (scores and recommendations) and [`coaching.py`](backend/app/coaching.py) (comments and roadmap).

## The roadmap model

The chance shown on a roadmap comes from a logistic regression trained on public Codeforces histories. It uses your rating, recent trend, best rating, contest count, weekly solves and the difficulty of your recent solves.

It was trained on 273 users. To test it, 69 of them were held back and predicted by a model that had not seen them:

| Measure | Model | Always guessing the average |
| --- | --- | --- |
| AUC (higher is better, 0.5 is chance) | **0.868** | 0.5 |
| Brier score (lower is better) | **0.125** | 0.195 |

**How to read the result**

- Predictions between 70% and 90% were too optimistic in the test. When the model said 75%, 58% reached the target. When it said 85%, 73% did.
- It learned from people who kept competing, so it doesn't account for someone who stops.
- It finds patterns, not causes. More practice goes with better chances, but the model can't prove how much practice alone adds.
- Users with fewer than six rated contests don't get an estimate, because early ratings move too much.

The weights and full test results are in [`model.json`](backend/app/model.json).

<details>
<summary>Train the model again</summary>

```bash
cd backend
pip install -r requirements-train.txt
python ml/collect.py --out ../../histories.jsonl --users 300
python ml/train.py --data ../../histories.jsonl
```

Collecting takes several seconds per user because of the Codeforces rate limit. You can stop it and start again later. Handles are not written to the data file. Keep that file out of the repository.

</details>

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, plain CSS, hand-written SVG charts |
| Backend | Python, FastAPI, httpx |
| Machine learning | scikit-learn for training. The live site needs only plain Python to predict |
| Data | Public Codeforces API, plus CodeChef and AtCoder profiles |
| Tests | pytest |
| Hosting | One Docker container on Render, where the backend also serves the frontend |

### Project structure

```
CodeForces_Coach/
├── backend/
│   ├── app/
│   │   ├── main.py          API routes, serves the built site
│   │   ├── analysis.py      Tag scores, practice range, recommendations
│   │   ├── coaching.py      Habits, comments, roadmap
│   │   ├── model.py         Predicts with the trained weights
│   │   ├── model.json       Trained weights and test results
│   │   ├── cf_client.py     Codeforces API client with rate limiting and retries
│   │   ├── platforms.py     CodeChef and AtCoder profiles
│   │   ├── cache.py         In-memory cache with expiry
│   │   └── demo.py          Generated demo data
│   ├── ml/                  Data collection and model training
│   └── tests/               pytest tests
├── frontend/
│   └── src/
│       ├── pages/           Home, Dashboard, Roadmap, Practice list
│       ├── components/      Charts, cards, coach panel, navigation
│       └── config.ts        GitHub link and author handle
├── docs/                    Screenshots
├── Dockerfile               Builds the frontend, then runs the API
└── render.yaml              Render deployment settings
```

## Getting started

You need [Python](https://www.python.org/) 3.11 or newer, [Node.js](https://nodejs.org/) 20 or newer, and Git.

```bash
git clone https://github.com/shmaruf7/CodeForces_Coach.git
cd CodeForces_Coach
```

The backend and frontend run in two terminals.

**Terminal 1: backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

If PowerShell blocks the activation script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again.

**Terminal 2: frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and start with the demo profile. If the site can't reach the backend, check that http://localhost:8000/api/health returns `{"ok":true}`.

**Run the tests**

```bash
cd backend
python -m pytest -q
```

**Run everything in Docker**

```bash
docker build -t cf-coach .
docker run -p 8000:8000 cf-coach
```

Then open http://localhost:8000.

## API reference

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | `{"ok": true}` |
| `GET /api/analyze/{handle}` | The full report: profile, tag scores, comments, recommendations and history |
| `GET /api/roadmap/{handle}` | A dated plan to the next rank, with the estimated chance |
| `GET /api/platform/{site}/{handle}` | A profile summary, where `site` is `codechef` or `atcoder` |
| `GET /api/solved/{handle}` | Keys of all solved problems, used to update the practice list |

**Options for `/api/analyze`**

| Parameter | Values |
| --- | --- |
| `goal` | `weak` (default), `strong`, `rank`, `speed`, `warmup` |
| `blocker` | `ideas`, `bugs`, `slow`, `topics`, `habit` |
| `focus` | A Codeforces tag, such as `dp` |
| `page` | 0 to 20, for different problems |
| `refresh` | `true` fetches new data, at most once a minute per handle |

**Options for `/api/roadmap`**

| Parameter | Values |
| --- | --- |
| `months` | 1 to 12 (default 4) |
| `goal` | `rank` (default), `strong`, `weak` |
| `hours` | 1 to 60 hours a week. Leave it out to use the pace read from the handle |

Use `demo` as the handle to get generated data for the report, roadmap and solved list. Interactive docs are at [`/docs`](https://codeforces-coach-t0nb.onrender.com/docs).

## Deployment

The project deploys as one Docker service. On [Render](https://render.com), choose **New**, then **Blueprint**, and select the repository. Render reads [`render.yaml`](render.yaml), and later pushes to the connected branch redeploy the site.

To host the frontend and backend on different domains, set these environment variables:

| Variable | Where | Value |
| --- | --- | --- |
| `VITE_API_BASE` | Frontend, at build time | The backend's URL |
| `CORS_ORIGINS` | Backend | The frontend's URL. Separate several with commas |

## Limitations

- Codeforces allows about one request every two seconds, so a first analysis takes around ten seconds. Results are then cached for ten minutes.
- The cache is held in memory and is lost when the server restarts.
- Recommendations use Codeforces data only. CodeChef and AtCoder don't provide the solved topics needed for tag scores.
- CodeChef has no public profile API, so its numbers are read from the profile page and can break if that page changes.
- Gym contests are ignored, and problems without a rating are not recommended.

## Future work

- Team view for ICPC, showing weak topics across three handles
- Upsolving list built from the contests you took part in
- Practice contests made from Codeforces problems
- Dark mode

## Contributing

Suggestions and bug reports are welcome. Open an [issue](https://github.com/shmaruf7/CodeForces_Coach/issues) to discuss a change, or send a pull request. Please run the tests before you submit.

## License

Released under the [MIT License](LICENSE).

## Acknowledgements

Built by Shahadat Hossain Maruf ([shmaruf](https://codeforces.com/profile/shmaruf)). Data comes from the [Codeforces API](https://codeforces.com/apiHelp), CodeChef, AtCoder and [AtCoder Problems](https://kenkoooo.com/atcoder/). CF Coach is an independent project and is not affiliated with any of these sites.
