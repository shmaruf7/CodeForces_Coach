# CF Coach

A personal Codeforces practice coach. Enter a handle and CF Coach finds the problem tags you fail or avoid, then picks ten unsolved problems just above your level, each with the reason it was picked.

![Home page](docs/home.png)

**Live demo:** _add your Render link here after deploying_

## What it does

- **Questions first.** CF Coach asks what you want (fix weak points, build strengths, reach the next rank, contest speed, easy warm-up) and what usually stops you, then adapts.
- **Coach's comments.** A headline on how the handle is doing and up to six remarks on trend, difficulty, topics and accuracy, most with a button that opens matching problems.
- **Roadmap to the next rank.** Pick 2, 4, 6 or 12 months. The weekly amount is read from your handle, and only asked when there is too little recent practice. You get dated topic blocks with real problems, and odds from a trained model.
- **CodeChef and AtCoder.** Optional handles add rating, best, solve count and recent form.
- **Weakest tags.** Every common tag gets a weakness score from 0 to 1, based on how often you fail it, how far your solves in it sit below your rating, and how much you avoid it compared with the whole problemset.
- **Practise these next.** Ten unsolved problems rated 100 to 300 above your level. Each one targets one of your weakest tags. Click a tag to focus the list on it.
- **Progress.** Rating history with rank bands, verdict breakdown, a one-year activity heatmap, and problems you tried but never solved.
- **Practice list.** Save problems, track them as To do, Trying or Solved, and let CF Coach check Codeforces to mark solved ones automatically. Stored in your browser, no account needed.
- **Demo profile.** Open `/#/u/demo` to see the full dashboard with generated data, without calling Codeforces.

The full method is on the site's Method page and in [`backend/app/analysis.py`](backend/app/analysis.py).

![Dashboard](docs/dashboard.png)

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, hand-written SVG charts, plain CSS |
| Backend | Python, FastAPI, httpx |
| Data | Public Codeforces API, cached in memory (10 min for users, 24 h for the problemset) |
| Hosting | One Docker container; the backend serves the built frontend |

## Project structure

```
cf-coach/
├── backend/
│   ├── app/
│   │   ├── main.py         API routes, serves the built site
│   │   ├── cf_client.py    Codeforces API calls, 2-second throttle, retries
│   │   ├── cache.py        In-memory cache with expiry
│   │   ├── analysis.py     Tag scores, practice range, recommendations
│   │   ├── coaching.py     Habits, comments, roadmap
│   │   ├── model.py        Uses the trained numbers in model.json
│   │   ├── platforms.py    CodeChef and AtCoder profiles
│   │   └── demo.py         Generated demo data
│   ├── ml/                 Collects data and trains the roadmap model
│   ├── tests/              pytest tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/          Home, Dashboard, Roadmap, Practice list
│   │   ├── components/     Charts, cards, navigation
│   │   ├── styles.css      Colours, type and layout
│   │   └── config.ts       Your GitHub link and handle
│   └── package.json
├── Dockerfile              Builds the frontend, then runs the API
└── render.yaml             One-click deploy on Render
```

---

## 1. Run it on your computer

### What you need

- **Python 3.11 or newer**: check with `python --version`
- **Node.js 20 or newer**: check with `node --version` (download from nodejs.org)
- **Git**: check with `git --version`

You run two terminals: one for the backend, one for the frontend.

### Terminal 1: backend (port 8000)

**Windows (PowerShell)**

```powershell
cd cf-coach\backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

If PowerShell refuses to run `Activate.ps1`, run this once and try again:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

**macOS / Linux**

```bash
cd cf-coach/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Check it works: open http://localhost:8000/api/health. You should see `{"ok":true}`.
The interactive API docs are at http://localhost:8000/docs.

### Terminal 2: frontend (port 5173)

```bash
cd cf-coach/frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Try the demo profile first, then your own handle.
Vite forwards every `/api` request to the backend on port 8000, so both must be running. If the site says it can't reach the backend, check that terminal 1 is still running and shows `Uvicorn running on http://127.0.0.1:8000`.

### Run the tests

```bash
cd backend
python -m pytest -q
```

### Personalise it

Edit `frontend/src/config.ts`:

```ts
export const GITHUB_URL = 'https://github.com/<your-username>/cf-coach'
export const AUTHOR_HANDLE = 'M_41_M'
```

---

## 2. Put it on GitHub

1. Go to https://github.com/new and create a repository called `cf-coach`. Leave "Add a README" unticked, because this project already has one.
2. In a terminal inside the `cf-coach` folder:

```bash
git init
git add .
git commit -m "First version of CF Coach"
git branch -M main
git remote add origin https://github.com/<your-username>/cf-coach.git
git push -u origin main
```

`.gitignore` already keeps `node_modules`, `.venv` and build output out of the repository.

To push later changes:

```bash
git add .
git commit -m "Describe what you changed"
git push
```

---

## 3. Deploy it (free) on Render

The Dockerfile builds the frontend and runs the backend in one container, so you deploy one service.

1. Sign up at https://render.com with your GitHub account.
2. Click **New +**, then **Blueprint**.
3. Pick your `cf-coach` repository. Render reads `render.yaml` and shows one web service called `cf-coach` on the free plan.
4. Click **Apply**. The first build takes about 5 minutes.
5. When it says **Live**, open the URL Render shows, for example `https://cf-coach.onrender.com`.
6. Check `https://<your-app>.onrender.com/api/health` returns `{"ok":true}`.

Every `git push` to `main` redeploys automatically.

**If you'd rather not use the Blueprint:** New + → Web Service → pick the repo → Language: **Docker** → Instance type: **Free** → Health check path: `/api/health` → Create.

**Good to know about the free plan:** the service sleeps after about 15 minutes without visitors. The next visit wakes it in 30 to 60 seconds, then it's fast again. The cache also resets on each wake-up.

### Alternative: Hugging Face Spaces

1. Create a new Space at https://huggingface.co/new-space, choose **Docker** and **Blank**.
2. Push this project to the Space's git repository (or link it from GitHub).
3. In the Space's `README.md` header, add `app_port: 8000`.

### Alternative: frontend on Vercel, backend elsewhere

Only if you want them on separate domains:

- Backend: set the environment variable `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
- Frontend on Vercel: root directory `frontend`, build command `npm run build`, output `dist`, and environment variable `VITE_API_BASE=https://<your-backend-url>`

---

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | `{"ok": true}` |
| `GET /api/analyze/{handle}` | Full report: profile, tag scores, recommendations, rating history, activity, verdicts |
| `GET /api/analyze/{handle}?focus=dp` | Same, with recommendations limited to one tag |
| `GET /api/analyze/{handle}?refresh=true` | Re-fetch from Codeforces (at most once a minute per handle) |
| `GET /api/analyze/{handle}?goal=rank&blocker=slow&page=1` | `goal`: weak, strong, rank, speed, warmup. `blocker`: ideas, bugs, slow, topics, habit. `page` gives different problems |
| `GET /api/roadmap/{handle}?months=4&goal=rank&hours=6` | Roadmap for 1 to 12 months. Leave out `hours` to use the pace of the handle |
| `GET /api/platform/codechef/{handle}` | CodeChef profile summary. Also `atcoder` |
| `GET /api/solved/{handle}` | Keys of all solved problems, used to sync the practice list |

Use `demo` as the handle for generated data.

## The roadmap model

`backend/app/model.json` holds a logistic regression that estimates the chance of touching a target rating within some months. The file also records its test scores, measured on people who were left out of training. To train it again:

```bash
cd backend
pip install -r requirements-train.txt
python ml/collect.py --out ../../histories.jsonl --users 300
python ml/train.py --data ../../histories.jsonl
```

Collecting takes several seconds per user because of the Codeforces rate limit, and can be stopped and resumed. Keep the data file out of the repository.

Limits: it learned from people who kept competing, and it finds patterns, not causes. More practice goes with better odds, but that does not prove how much practice alone adds.

## Notes

- CodeChef has no public profile API, so its numbers are read from the profile page and can break if that page changes.

- Codeforces allows about one API request every two seconds. A first analysis makes four requests, so it takes around ten seconds. Later visits load from the cache.
- Gym contests are ignored. Problems without a rating are left out of recommendations.
- Not affiliated with Codeforces.

## Ideas for the next version

- Contests from Codeforces problems, hosted by site admins
- Team view for ICPC: weak tags across three handles
- Upsolve list built from the contests you took part in
- Dark mode

## Licence

MIT
