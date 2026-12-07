import { GameBank } from '../library/GameBank'
import { GamePage } from '../library/GamePage'
import { Guide } from '../library/Guide'
import { Sports } from './Sports'

export type LibrarySection = 'schedule' | 'games' | 'guide'

const TABS: { key: LibrarySection; label: string; href: string }[] = [
  { key: 'schedule', label: 'Schedule', href: '#/library' },
  { key: 'games', label: 'Game Bank', href: '#/library/games' },
  { key: 'guide', label: 'Guide', href: '#/library/guide' },
]

// Reference for the whole club: the sports schedule, the Game Bank and how Pit Crew works.
// Viewers (anyone outside the club) see only the schedule.
export function Library({ section, gameId, club }: { section: LibrarySection; gameId?: string; club: boolean }) {
  if (!club) return <Sports />
  if (gameId) return <GamePage key={gameId} id={gameId} />
  return (
    <div className="stack">
      <nav className="subtabs cols-3" aria-label="Library sections">
        {TABS.map((t) => (
          <a key={t.key} className="subtab" href={t.href} aria-current={t.key === section ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {section === 'schedule' && <Sports />}
      {section === 'games' && <GameBank />}
      {section === 'guide' && <Guide />}
    </div>
  )
}
