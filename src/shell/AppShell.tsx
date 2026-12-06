import type { User } from 'firebase/auth'
import { isEditorRole } from '../lib/permissions'
import { EventPage } from '../screens/EventPage'
import { Events } from '../screens/Events'
import { MyStuff } from '../screens/MyStuff'
import { Sports } from '../screens/Sports'
import { Roster } from '../screens/Roster'
import { Settings } from '../screens/Settings'
import { useMode } from './ModeContext'
import { NavBar, type Tab } from './NavBar'
import { useRoute } from './useRoute'

const TITLES: Record<Tab, string> = { events: 'Events', sports: 'Sports', mine: 'My stuff', roster: 'Roster', settings: 'Settings' }

export function AppShell({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  const route = useRoute()
  // Hand-ordered: the core task first, settings last. Viewers own no work, so no My stuff.
  const tabs: Tab[] = [
    'events',
    'sports',
    ...(mode.can('markOwnTaskDone') ? (['mine'] as Tab[]) : []),
    ...(mode.can('manageClub') ? (['roster'] as Tab[]) : []),
    'settings',
  ]
  const tab: Tab = (tabs as string[]).includes(route.tab) ? (route.tab as Tab) : 'events'
  const eventId = tab === 'events' ? route.id : undefined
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
        {eventId ? (
          <a className="back-link" href="#/events">
            <span aria-hidden="true">‹</span> Events
          </a>
        ) : (
          <h1 className="screen-title">{TITLES[tab]}</h1>
        )}
        {canPreview && !mode.previewing && (
          <button className="text-button" onClick={() => mode.setPreviewing(true)}>
            Preview as viewer
          </button>
        )}
      </header>

      <main className="screen">
        {tab === 'events' && !eventId && <Events user={user} />}
        {eventId && <EventPage key={eventId} id={eventId} sub={route.sub} user={user} />}
        {tab === 'sports' && <Sports />}
        {tab === 'mine' && <MyStuff user={user} />}
        {tab === 'roster' && <Roster me={user} />}
        {tab === 'settings' && <Settings user={user} onSignOut={onSignOut} />}
      </main>

      <NavBar tabs={tabs} current={tab} onChange={(t) => (window.location.hash = `/${t}`)} titles={TITLES} />
    </div>
  )
}
