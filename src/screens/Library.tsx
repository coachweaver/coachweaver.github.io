import type { User } from 'firebase/auth'
import { SpeedHost } from '../speed/SpeedHost'
import { GameBank } from '../library/GameBank'
import { GameForm } from '../library/GameForm'
import { GamePage } from '../library/GamePage'
import { LibraryHome } from '../library/LibraryHome'
import { Playbook } from '../library/Playbook'
import { Guide } from '../library/Guide'
import { WhosWho } from '../library/WhosWho'
import { Sports } from './Sports'

export type LibrarySection = 'home' | 'schedule' | 'games' | 'guide' | 'speed' | 'who' | 'playbook'

const TITLES: Record<Exclude<LibrarySection, 'home'>, string> = {
  schedule: 'Sports schedule',
  games: 'Game Bank',
  guide: 'Guide',
  speed: 'Speed dating',
  who: 'Who’s Who',
  playbook: 'Playbook',
}

// Reference for the whole club. The home screen leads to the sports schedule, the Game Bank,
// the Playbook, Who's Who and the Guide. Viewers (anyone outside the club) see only the schedule.
// Sponsors also get Speed dating: running a session and reading its results.
export function Library({ section, gameId, gameEdit, club, user, host }: { section: LibrarySection; gameId?: string; gameEdit?: boolean; club: boolean; user: User; host: boolean }) {
  if (!club) return <Sports />
  if (gameId === 'new') return <GameForm uid={user.uid} />
  if (gameId && gameEdit) return <GameForm key={gameId} id={decodeURIComponent(gameId)} uid={user.uid} />
  if (gameId) return <GamePage key={gameId} id={gameId} uid={user.uid} />
  if (section === 'home') return <LibraryHome host={host} />
  return (
    <div className="stack">
      <h2 className="section-title">{TITLES[section]}</h2>
      {section === 'schedule' && <Sports />}
      {section === 'games' && <GameBank uid={user.uid} />}
      {section === 'guide' && <Guide />}
      {section === 'who' && <WhosWho />}
      {section === 'playbook' && <Playbook uid={user.uid} />}
      {section === 'speed' && host && <SpeedHost user={user} />}
    </div>
  )
}
