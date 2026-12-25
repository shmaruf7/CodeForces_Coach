import { useState, type FormEvent } from 'react'
import { AUTHOR_HANDLE, AUTHOR_NAME, GITHUB_URL } from '../config'
import { go } from '../format'
import { getLastHandle, usePractice } from '../storage'

export function Logo() {
  return (
    <svg className="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--ink)" />
      <rect x="7" y="7" width="8" height="8" rx="1.5" fill="var(--paper)" />
      <rect x="17" y="7" width="8" height="8" rx="1.5" fill="var(--soft)" />
      <rect x="7" y="17" width="8" height="8" rx="1.5" fill="var(--soft)" />
      <rect x="17" y="17" width="8" height="8" rx="1.5" fill="var(--paper)" />
    </svg>
  )
}

export function Chevron() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function External() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M9 3h4v4M13 3 7.5 8.5M11 9.5V13H3V5h3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Nav({ route }: { route: string }) {
  const { items } = usePractice()
  const open = items.filter((i) => i.status !== 'solved').length
  return (
    <header className="nav">
      <div className="container nav-inner">
        <a href="#/" className="brand" aria-label="CF Coach home">
          <Logo />
          <span>CF Coach</span>
        </a>
        <nav className="nav-links" aria-label="Main">
          <a href="#/method" aria-current={route === 'method' ? 'page' : undefined}>Method</a>
          <a href={`#/u/${encodeURIComponent(getLastHandle() ?? 'demo')}/roadmap`} aria-current={route === 'roadmap' ? 'page' : undefined}>Roadmap</a>
          <a href="#/practice" aria-current={route === 'practice' ? 'page' : undefined}>
            Practice list{open > 0 && <span className="count">{open}</span>}
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <a
          href="#/"
          className="btn btn-primary btn-sm nav-cta"
          onClick={() => setTimeout(() => document.getElementById('handle-input')?.focus(), 50)}
        >
          Analyse a handle
        </a>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="brand brand-quiet">
          <Logo />
          <span>CF Coach</span>
        </div>
        <p>
          Built by {AUTHOR_NAME} ({AUTHOR_HANDLE}) between contests. Uses the public Codeforces API and isn't affiliated with Codeforces.
        </p>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer">Source on GitHub</a>
      </div>
    </footer>
  )
}

export function HandleForm({ size = 'md', initial = '' }: { size?: 'md' | 'lg'; initial?: string }) {
  const [value, setValue] = useState(initial)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const handle = value.trim()
    if (handle) go(`/u/${encodeURIComponent(handle)}`)
  }
  return (
    <form className={`handle-form handle-form-${size}`} onSubmit={submit} role="search">
      <label htmlFor={size === 'lg' ? 'handle-input' : undefined} className="sr-only">
        Codeforces handle
      </label>
      <input
        id={size === 'lg' ? 'handle-input' : undefined}
        className="input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Codeforces handle"
        autoComplete="off"
        spellCheck={false}
        maxLength={24}
      />
      <button className="btn btn-primary" type="submit">
        Analyse
      </button>
    </form>
  )
}
