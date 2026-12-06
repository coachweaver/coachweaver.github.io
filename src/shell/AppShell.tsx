import type { User } from 'firebase/auth'
import { isEditorRole } from '../lib/permissions'
import { Events } from '../screens/Events'
import { Roster } from '../screens/Roster'
import { Settings } from '../screens/Settings'
import { useMode } from './ModeContext'
import { NavBar, type Tab } from './NavBar'
import { useHashTab } from './useHashTab'

const TITLES: Record<Tab, string> = { events: 'Events', roster: 'Roster', settings: 'Settings' }

export function AppShell({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  // Hand-ordered: the core task first, settings last, the sponsor-only roster between them.
  const tabs: Tab[] = mode.can('manageClub') ? ['events', 'roster', 'settings'] : ['events', 'settings']
  const [tab, setTab] = useHashTab(tabs, 'events')
  const canPreview = isEditorRole(mode.role)

  return (
    <div className="shell">
      {mode.previewing && (
        <div className="preview-banner" role="status">
          <p>Previewing as a viewer</p>
          <button className="banner-button" onClick={() => mode.setPreviewing(false)}>
            Exit preview
          </button>
        </div>
      )}

      <header className="topbar">
        <h1 className="screen-title">{TITLES[tab]}</h1>
        {canPreview && !mode.previewing && (
          <button className="text-button" onClick={() => mode.setPreviewing(true)}>
            Preview as viewer
          </button>
        )}
      </header>

      <main className="screen">
        {tab === 'events' && <Events />}
        {tab === 'roster' && <Roster me={user} />}
        {tab === 'settings' && <Settings user={user} onSignOut={onSignOut} />}
      </main>

      <NavBar tabs={tabs} current={tab} onChange={setTab} titles={TITLES} />
    </div>
  )
}
