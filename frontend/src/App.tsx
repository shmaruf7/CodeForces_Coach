import { useEffect, useState } from 'react'
import { Footer, Nav } from './components/Chrome'
import { Dashboard } from './pages/Dashboard'
import { Home, MethodPage } from './pages/Home'
import { Practice } from './pages/Practice'
import { RoadmapPage } from './pages/Roadmap'

type Route = { name: 'home' } | { name: 'method' } | { name: 'practice' } | { name: 'dashboard' | 'roadmap'; handle: string }

function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (parts[0] === 'u' && parts[1]) return { name: parts[2] === 'roadmap' ? 'roadmap' : 'dashboard', handle: decodeURIComponent(parts[1]) }
  if (parts[0] === 'practice') return { name: 'practice' }
  if (parts[0] === 'method') return { name: 'method' }
  return { name: 'home' }
}

const TITLES: Record<Route['name'], string> = {
  home: 'CF Coach',
  method: 'Method | CF Coach',
  practice: 'Practice list | CF Coach',
  dashboard: 'CF Coach',
  roadmap: 'Roadmap | CF Coach',
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))

  useEffect(() => {
    const onChange = () => {
      setRoute(parse(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    document.title = route.name === 'dashboard' ? `${route.handle} | CF Coach` : TITLES[route.name]
  }, [route])

  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        Skip to content
      </a>
      <Nav route={route.name} />
      <main id="main" tabIndex={-1}>
        {route.name === 'home' && <Home />}
        {route.name === 'method' && <MethodPage />}
        {route.name === 'practice' && <Practice />}
        {route.name === 'roadmap' && <RoadmapPage key={route.handle.toLowerCase()} handle={route.handle} />}
        {route.name === 'dashboard' &&<Dashboard key={route.handle.toLowerCase()} handle={route.handle} />}
      </main>
      <Footer />
    </>
  )
}
