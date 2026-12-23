import type { Blocker, Goal, PlatformProfile, Report, Roadmap } from './types'

// Empty in development (Vite proxies /api) and when the backend serves the site.
// Set VITE_API_BASE only if the frontend is hosted separately, e.g. on Vercel.
const BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

async function get<T>(path: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path)
  } catch {
    throw new ApiError("Can't reach the CF Coach server. Check that the backend is running.", 0)
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    if (!body?.detail && res.status >= 500) {
      // No JSON from our API means the dev proxy couldn't reach the backend at all.
      throw new ApiError(
        "Can't reach the CF Coach backend. Start it with: uvicorn app.main:app --reload --port 8000 (in the backend folder), then try again.",
        res.status,
      )
    }
    throw new ApiError(body?.detail ?? `Request failed with status ${res.status}.`, res.status)
  }
  return body as T
}

export interface View {
  focus: string | null
  goal: Goal
  page: number
  blocker: Blocker | null
}

export function fetchRoadmap(handle: string, months: number, goal: Goal, hours: number | null) {
  const params = new URLSearchParams({ months: String(months), goal })
  if (hours) params.set('hours', String(hours))
  return get<Roadmap>(`/api/roadmap/${encodeURIComponent(handle)}?${params}`)
}

export function fetchPlatform(platform: 'codechef' | 'atcoder', handle: string) {
  return get<PlatformProfile>(`/api/platform/${platform}/${encodeURIComponent(handle)}`)
}

export function fetchReport(handle: string, view: Partial<View> = {}, refresh = false) {
  const params = new URLSearchParams()
  if (view.focus) params.set('focus', view.focus)
  if (view.goal) params.set('goal', view.goal)
  if (view.blocker) params.set('blocker', view.blocker)
  if (view.page) params.set('page', String(view.page))
  if (refresh) params.set('refresh', 'true')
  const query = params.toString() ? `?${params}` : ''
  return get<Report>(`/api/analyze/${encodeURIComponent(handle)}${query}`)
}

export function fetchSolved(handle: string) {
  return get<{ solved: string[] }>(`/api/solved/${encodeURIComponent(handle)}`)
}
