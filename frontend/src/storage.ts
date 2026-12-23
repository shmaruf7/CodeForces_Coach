import { useCallback, useEffect, useState } from 'react'
import type { Blocker, Goal, Problem, Roadmap } from './types'

export type Status = 'todo' | 'trying' | 'solved'
export interface Saved extends Problem {
  status: Status
  addedAt: number
}

const LIST_KEY = 'cfcoach.practice'
const HANDLE_KEY = 'cfcoach.handle'
const CHANGED = 'cfcoach:practice'

function read(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(LIST_KEY) || '[]')
  } catch {
    return []
  }
}

function write(items: Saved[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(items))
  } catch {
    /* storage full or blocked: the list just won't persist */
  }
  window.dispatchEvent(new Event(CHANGED))
}

export function usePractice() {
  const [items, setItems] = useState<Saved[]>(read)

  useEffect(() => {
    const sync = () => setItems(read())
    window.addEventListener(CHANGED, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CHANGED, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const add = useCallback((p: Problem) => {
    const current = read()
    if (current.some((i) => i.key === p.key)) return
    const { key, contestId, index, name, rating, tags, url, focusTag } = p
    write([{ key, contestId, index, name, rating, tags, url, focusTag, status: 'todo', addedAt: Date.now() }, ...current])
  }, [])

  const remove = useCallback((key: string) => write(read().filter((i) => i.key !== key)), [])

  const setStatus = useCallback(
    (key: string, status: Status) => write(read().map((i) => (i.key === key ? { ...i, status } : i))),
    [],
  )

  /** Marks every saved problem in `solved` as solved. Returns how many changed. */
  const markSolved = useCallback((solved: Set<string>) => {
    let changed = 0
    const next = read().map((i) => {
      if (i.status !== 'solved' && solved.has(i.key)) {
        changed++
        return { ...i, status: 'solved' as Status }
      }
      return i
    })
    write(next)
    return changed
  }, [])

  const has = useCallback((key: string) => items.some((i) => i.key === key), [items])

  return { items, add, remove, setStatus, markSolved, has }
}

/* ---------- Answers and roadmaps, one of each per handle ---------- */

export interface Answers {
  goal: Goal
  blocker: Blocker | null
  codechef: string
  atcoder: string
}

function readFor<T>(key: string, handle: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}')[handle.toLowerCase()] ?? null
  } catch {
    return null
  }
}

function writeFor<T>(key: string, handle: string, value: T | null) {
  try {
    const all = JSON.parse(localStorage.getItem(key) || '{}')
    if (value === null) delete all[handle.toLowerCase()]
    else all[handle.toLowerCase()] = value
    localStorage.setItem(key, JSON.stringify(all))
  } catch {
    /* storage full or blocked: it just won't be remembered */
  }
}

export const getAnswers = (handle: string) => readFor<Answers>('cfcoach.answers', handle)
export const saveAnswers = (handle: string, a: Answers) => writeFor('cfcoach.answers', handle, a)
export const getRoadmap = (handle: string) => readFor<Roadmap>('cfcoach.roadmaps', handle)
export const saveRoadmap = (handle: string, r: Roadmap | null) => writeFor('cfcoach.roadmaps', handle, r)

export function getLastHandle(): string | null {
  try {
    return localStorage.getItem(HANDLE_KEY)
  } catch {
    return null
  }
}

export function setLastHandle(handle: string) {
  try {
    localStorage.setItem(HANDLE_KEY, handle)
  } catch {
    /* ignore */
  }
}
