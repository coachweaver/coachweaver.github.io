import type { User } from 'firebase/auth'
import { SpeedHost } from '../speed/SpeedHost'
import { GameBank } from '../library/GameBank'
import { GamePage } from '../library/GamePage'
import { Guide } from '../library/Guide'
import { WhosWho } from '../library/WhosWho'
import { Sports } from './Sports'

export type LibrarySection = 'schedule' | 'games' | 'guide' | 'speed' | 'who'

const TABS: { key: LibrarySection; label: string; href: string }[] = [
  { key: 'schedule', label: 'Schedule', href: '#/library' },
  { key: 'games', label: 'Game Bank', href: '#/library/games' },
  { key: 'guide', label: 'Guide', href: '#/library/guide' },
  { key: 'speed', label: 'Speed dating', href: '#/library/speed' },
]

// Reference for the whole club: the sports schedule, the Game Bank and how Pit Crew works.
// Viewers (anyone outside the club) see only the schedule.
// Sponsors also get Speed dating: running a session and reading its results.
export function Library({ section, gameId, club, user, host }: { section: LibrarySection; gameId?: string; club: boolean; user: User; host: boolean }) {
  if (!club) return <Sports />
  if (gameId) return <GamePage key={gameId} id={gameId} />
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
      {section === 'games' && <GameBank />}
      {section === 'guide' && <Guide />}
      {section === 'who' && <WhosWho />}
      {section === 'speed' && host && <SpeedHost user={user} />}
    </div>
  )
}
