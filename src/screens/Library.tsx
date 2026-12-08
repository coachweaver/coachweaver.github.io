import type { User } from 'firebase/auth'
import { SpeedHost } from '../speed/SpeedHost'
import { GameBank } from '../library/GameBank'
import { GameForm } from '../library/GameForm'
import { GamePage } from '../library/GamePage'
import { Playbook } from '../library/Playbook'
import { Guide } from '../library/Guide'
import { WhosWho } from '../library/WhosWho'
import { Sports } from './Sports'

export type LibrarySection = 'schedule' | 'games' | 'guide' | 'speed' | 'who' | 'playbook'

const TABS: { key: LibrarySection; label: string; href: string }[] = [
  { key: 'schedule', label: 'Schedule', href: '#/library' },
  { key: 'games', label: 'Game Bank', href: '#/library/games' },
  { key: 'guide', label: 'Guide', href: '#/library/guide' },
  { key: 'speed', label: 'Speed dating', href: '#/library/speed' },
]

// Reference for the whole club: the sports schedule, the Game Bank and how Pit Crew works.
// Viewers (anyone outside the club) see only the schedule.
// Sponsors also get Speed dating: running a session and reading its results.
export function Library({ section, gameId, gameEdit, club, user, host }: { section: LibrarySection; gameId?: string; gameEdit?: boolean; club: boolean; user: User; host: boolean }) {
  if (!club) return <Sports />
  if (gameId === 'new') return <GameForm uid={user.uid} />
  if (gameId && gameEdit) return <GameForm key={gameId} id={decodeURIComponent(gameId)} uid={user.uid} />
  if (gameId) return <GamePage key={gameId} id={gameId} uid={user.uid} />
  return (
    <div className="stack">
      <nav className={`subtabs ${host ? 'cols-4' : 'cols-3'}`} aria-label="Library sections">
        {TABS.filter((t) => host || t.key !== 'speed').map((t) => (
          <a key={t.key} className="subtab" href={t.href} aria-current={t.key === section ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {section === 'schedule' && <Sports />}
      {section === 'games' && <GameBank uid={user.uid} />}
      {section === 'guide' && <Guide />}
      {section === 'who' && <WhosWho />}
      {section === 'playbook' && <Playbook uid={user.uid} />}
      {section === 'speed' && host && <SpeedHost user={user} />}
    </div>
  )
}
