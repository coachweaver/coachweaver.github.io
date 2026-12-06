import { useEffect, useState } from 'react'

// The open tab lives in the address (#/roster), so reload and the back button keep your place.
export function useHashTab<T extends string>(tabs: readonly T[], fallback: T): [T, (tab: T) => void] {
  const read = (): T => {
    const name = window.location.hash.replace(/^#\/?/, '') as T
    return tabs.includes(name) ? name : fallback
  }
  const [tab, setTab] = useState<T>(read)

  useEffect(() => {
    const onChange = () => setTab(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.join(), fallback])

  // If the tab isn't allowed (a viewer opening #/roster), show the fallback instead.
  const current = tabs.includes(tab) ? tab : fallback
  return [current, (next) => (window.location.hash = `/${next}`)]
}
