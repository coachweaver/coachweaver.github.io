import { useEffect, useState } from 'react'

// Light, dark, or whatever the device is set to. The choice is saved on this device only,
// because it is about the screen in front of you, not about the club. index.html applies the
// saved choice before the first paint so the page never flashes the wrong look.
export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'pitcrew-theme'
const BG = { light: '#f3f7fc', dark: '#0b2b66' }

export function savedTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement
  if (choice === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? BG.dark : BG.light))
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>(savedTheme)

  useEffect(() => {
    applyTheme(choice)
    if (choice !== 'system') return
    // Device default: follow the phone when it switches between light and dark.
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => applyTheme('system')
    mq.addEventListener('change', follow)
    return () => mq.removeEventListener('change', follow)
  }, [choice])

  function choose(next: ThemeChoice) {
    try {
      if (next === 'system') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {
      // Private browsing can block storage. The look still changes for this visit.
    }
    setChoice(next)
  }

  return [choice, choose]
}
