import { useState } from 'react'
import type { User } from 'firebase/auth'
import { Sheet } from '../components/Sheet'
import { isEditorRole, ROLE_LABELS } from '../lib/permissions'
import { EventPage } from '../screens/EventPage'
import { Events } from '../screens/Events'
import { Library, type LibrarySection } from '../screens/Library'
import { Mine, type MineSection } from '../screens/Mine'
import { LookPicker } from './LookPicker'
import { useMode } from './ModeContext'
import { NavBar, type Tab } from './NavBar'
import { useRoute, type Route } from './useRoute'
import { SpeedPlay } from '../speed/SpeedPlay'
import { SpeedRoom } from '../speed/SpeedRoom'
import { FeedbackButton } from '../feedback/FeedbackButton'

const TITLES: Record<Tab, string> = { events: 'Plans', library: 'Library', mine: 'My stuff' }

// Old addresses (before the three-button bar) still land in the right place.
function normalize(r: Route): Route {
  if (r.tab === 'sports') return { tab: 'library', id: 'schedule' }
  if (r.tab === 'roster' || r.tab === 'settings') return { tab: 'mine', id: r.tab }
  return r
}

export function AppShell({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  const route = normalize(useRoute())
  const club = mode.can('viewEvents')
  const canPreview = isEditorRole(mode.role)

  // Viewers (teachers, admins, students outside the club) get one page: the sports schedule.
  const tab: Tab = !club ? 'library' : route.tab === 'library' || route.tab === 'mine' ? route.tab : 'events'
  const eventId = tab === 'events' ? route.id : undefined
  const librarySection: LibrarySection = !club
    ? 'schedule'
    : route.id === 'games' || route.id === 'guide' || route.id === 'who' || route.id === 'playbook' || (route.id === 'speed' && mode.can('manageClub'))
      ? route.id
      : route.id === 'schedule'
        ? 'schedule'
        : 'home'
  const gameId = tab === 'library' && librarySection === 'games' ? route.sub : undefined
  const mineSection: MineSection =
    route.id === 'settings' || (route.id === 'roster' && mode.can('leadCrew')) ? route.id : 'work'

  // Speed Dating has its own full screens: the player's cards, and the projected room screen.
  if (route.tab === 'speed') {
    if (route.id === 'room' && mode.can('manageClub')) return <SpeedRoom />
    return (
      <div className="speed-screen">
        <header className="speed-top">
          <span className="speed-brand">Pep Rally Speed Dating</span>
          <a className="text-button" href={club ? '#/library/games' : '#/'}>
            {club ? 'Leave' : 'Sports'}
          </a>
        </header>
        <main className="speed-main">
          <SpeedPlay user={user} />
        </main>
      </div>
    )
  }

  let back: { href: string; label: string } | null = null
  if (eventId) back = { href: '#/events', label: 'Plans' }
  if (tab === 'library' && club && librarySection !== 'home') back = { href: '#/library', label: 'Library' }
  if (gameId) back = route.rest === 'edit' ? { href: `#/library/games/${gameId}`, label: 'Game' } : { href: '#/library/games', label: 'Game Bank' }

  // The Feedback pill floats on the three main screens (Plans, Library, My stuff), not on the
  // pages under them, and not while previewing as a viewer.
  const feedback = club && !mode.previewing && !back && mode.can('markOwnTaskDone')

  return (
    <div className={`shell${club ? '' : ' solo'}`}>
      {mode.previewing && (
        <div className="preview-banner" role="status">
          <p>Previewing as a viewer</p>
          <button className="banner-button" onClick={() => mode.setPreviewing(false)}>
            Exit preview
          </button>
        </div>
      )}

      <header className="topbar">
        {back ? (
          <a className="back-link" href={back.href}>
            <span aria-hidden="true">‹</span> {back.label}
          </a>
        ) : (
          <h1 className="screen-title">{club ? TITLES[tab] : 'Sports'}</h1>
        )}
        {canPreview && !mode.previewing && (
          <button className="text-button" onClick={() => mode.setPreviewing(true)}>
            Preview as viewer
          </button>
        )}
        {!club && !mode.previewing && <AccountButton user={user} onSignOut={onSignOut} />}
      </header>

      <main className={`screen${feedback ? ' has-feedback' : ''}`}>
        {tab === 'events' && !eventId && <Events user={user} />}
        {eventId && <EventPage key={eventId} id={eventId} sub={route.sub} user={user} />}
        {tab === 'library' && <Library section={librarySection} gameId={gameId} gameEdit={route.rest === 'edit'} club={club} user={user} host={mode.can('manageClub')} />}
        {tab === 'mine' && <Mine section={mineSection} user={user} onSignOut={onSignOut} />}
      </main>

      {feedback && <FeedbackButton uid={user.uid} />}
      {club && <NavBar current={tab} />}
    </div>
  )
}

// With no My stuff page, viewers still need the look and a way to sign out.
function AccountButton({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="text-button" onClick={() => setOpen(true)}>
        Account
      </button>
      <Sheet
        open={open}
        title="Account"
        onClose={() => setOpen(false)}
        footer={
          <button className="button secondary" onClick={onSignOut}>
            Sign out
          </button>
        }
      >
        <dl className="facts">
          <div>
            <dt>Signed in as</dt>
            <dd>{user.displayName ?? user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{ROLE_LABELS[mode.role]}</dd>
          </div>
        </dl>
        <p className="sheet-note">Club members plan pep rallies and home games here. A sponsor adds you to the club in the roster.</p>
        <LookPicker />
      </Sheet>
    </>
  )
}
