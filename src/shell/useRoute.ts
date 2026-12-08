import { useEffect, useState } from 'react'

export type Route = { tab: string; id?: string; sub?: string; rest?: string }

// Routes live in the address: #/events (Plans), #/events/<id>/tasks, #/library/games/<id>, #/mine/settings.
// Reload and the back button keep your place.
function read(): Route {
  const [tab = '', id, sub, rest] = window.location.hash.replace(/^#\/?/, '').split('/')
  return { tab, id: id || undefined, sub: sub || undefined, rest: rest || undefined }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function go(path: string) {
  window.location.hash = `/${path}`
}
