import type { User } from 'firebase/auth'
import { useMode } from '../shell/ModeContext'
import { MyStuff } from './MyStuff'
import { Roster } from './Roster'
import { Settings } from './Settings'

export type MineSection = 'work' | 'roster' | 'settings'

// Everything about you and the club: your assignments, the roster and roles (sponsors), and settings.
export function Mine({ section, user, onSignOut }: { section: MineSection; user: User; onSignOut: () => void }) {
  const mode = useMode()
  const tabs: { key: MineSection; label: string; href: string }[] = [
    { key: 'work', label: 'Assignments', href: '#/mine' },
    ...(mode.can('manageClub') ? [{ key: 'roster' as const, label: 'Roster', href: '#/mine/roster' }] : []),
    { key: 'settings', label: 'Settings', href: '#/mine/settings' },
  ]
  return (
    <div className="stack">
      <nav className={`subtabs cols-${tabs.length}`} aria-label="My stuff sections">
        {tabs.map((t) => (
          <a key={t.key} className="subtab" href={t.href} aria-current={t.key === section ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {section === 'work' && <MyStuff user={user} />}
      {section === 'roster' && <Roster me={user} />}
      {section === 'settings' && <Settings user={user} onSignOut={onSignOut} />}
    </div>
  )
}
