import { collection, doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import { usePeople } from '../events/data'
import { useAllGames } from '../games/crewGames'
import { mergeSchedule, type SportsEdit } from '../sports/edits'
import { nextGames } from '../sports/nextGame'
import { SportGlyph } from '../sports/SportIcon'
import { matchup } from '../sports/weeks'
import type { SportsDay } from '../sports/days'
import type { SportsGame } from '../../shared/sports'
import { todayInSchool } from '../../shared/milestones'

// Minutes since midnight in the school's time zone.
function nowMinutes() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/New_York' }).split(':')
  return Number(h) * 60 + Number(m)
}

function dayText(date: string, today: string) {
  const tomorrow = new Date(`${today}T12:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  if (date === today) return 'Today'
  if (date === tomorrow.toISOString().slice(0, 10)) return 'Tomorrow'
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

// The Library's front door. The next game reads like the gym scoreboard: the opponent big, then
// when, what time and where in cells. Below it, the two parts the crew opens most lead with their
// count, and the rest is a short list. Each part keeps one colour, as a light accent only: the
// words carry the meaning.
export function LibraryHome({ host }: { host: boolean }) {
  const mode = useMode()
  const schedule = useLiveDoc<{ games?: SportsGame[] }>(doc(db, 'sports', 'schedule'), [])
  const edits = useLiveQuery<SportsEdit>(collection(db, 'sportsEdits'), [])
  const dayDocs = useLiveQuery<SportsDay>(collection(db, 'sportsDays'), [])
  const bank = useAllGames()
  const playbook = useLiveQuery<{ title: string }>(collection(db, 'playbook'), [])
  const people = usePeople()

  const today = todayInSchool()
  const games = mergeSchedule(schedule.status === 'ready' ? schedule.data?.games ?? [] : [], edits.status === 'ready' ? edits.data : [], false)
  const { next, nextHome } = nextGames(games, today, nowMinutes())
  const days = new Map(dayDocs.status === 'ready' ? dayDocs.data.map((d) => [d.id, d]) : [])
  const drafts = bank.crew.filter((c) => c.status === 'draft').length
  const crewCount = people.list.filter((p) => p.onRoster || p.role === 'sponsor').length
  const theme = next ? days.get(next.date)?.theme : undefined
  const gamesN = bank.status === 'ready' ? bank.games.length : null
  const playN = playbook.status === 'ready' ? playbook.data.length : null

  return (
    <div className="lib-home">
      <a className="board" href="#/library/schedule" aria-label={next ? undefined : 'Sports schedule'}>
        <span className="board-top">
          <span>{next ? 'Next game' : 'Sports schedule'}</span>
          <span className="board-go">
            Schedule
            <Chevron />
          </span>
        </span>
        {schedule.status === 'loading' ? (
          <span className="board-empty">Loading the next game…</span>
        ) : next ? (
          <>
            <span className="board-match">{matchup(next)}</span>
            <span className="board-sport">
              <SportGlyph sport={next.sport} className="board-glyph" />
              {next.team ? `${next.team} ` : ''}
              {next.sport}
            </span>
            <span className="board-cells">
              <span className="board-cell">
                <span className="board-cell-label">Day</span>
                <span className="board-cell-value">{dayText(next.date, today)}</span>
              </span>
              <span className="board-cell">
                <span className="board-cell-label">Time</span>
                <span className="board-cell-value">{next.time || 'Not set'}</span>
              </span>
              <span className={`board-cell${next.homeAway === 'Home' ? ' home' : ''}`}>
                <span className="board-cell-label">Where</span>
                <span className="board-cell-value">{next.homeAway}</span>
              </span>
            </span>
            {theme && <span className="board-theme">Theme: {theme}</span>}
            {nextHome && (
              <span className="board-next">
                Next home game: {nextHome.sport} {matchup(nextHome)}, {dayText(nextHome.date, today)}
                {nextHome.time ? ` at ${nextHome.time}` : ''}
              </span>
            )}
          </>
        ) : (
          <span className="board-empty">No games on the schedule right now. Tap to see the season.</span>
        )}
      </a>

      <div className="lib-counts">
        <a className="lib-count tn-green" href="#/library/games">
          <span className="lib-count-n">{gamesN ?? ' '}</span>
          <span className="lib-count-text">
            <span className="lib-count-title">Game Bank</span>
            <span className="lib-count-sub">{drafts ? `${drafts} ${drafts === 1 ? 'draft' : 'drafts'} waiting for approval` : 'Games to run. Add your own.'}</span>
          </span>
          <Chevron />
        </a>
        <a className="lib-count tn-orange" href="#/library/playbook">
          <span className="lib-count-n">{playN ?? ' '}</span>
          <span className="lib-count-text">
            <span className="lib-count-title">Playbook</span>
            <span className="lib-count-sub">Ideas, themes, chants and the archive</span>
          </span>
          <Chevron />
        </a>
      </div>

      <ul className="lib-list">
        <li>
          <a className="tn-indigo" href="#/library/who">
            <span className="lib-mark" aria-hidden="true" />
            <span className="lib-list-title">Who’s Who</span>
            <span className="lib-list-note">{crewCount ? `${crewCount} people` : ''}</span>
            <Chevron />
          </a>
        </li>
        <li>
          <a className="tn-teal" href="#/library/guide">
            <span className="lib-mark" aria-hidden="true" />
            <span className="lib-list-title">Guide</span>
            <span className="lib-list-note">How we plan</span>
            <Chevron />
          </a>
        </li>
        {host && mode.can('manageClub') && (
          <li>
            <a className="tn-pink" href="#/library/speed">
              <span className="lib-mark" aria-hidden="true" />
              <span className="lib-list-title">Speed dating</span>
              <span className="lib-list-note">Sponsors</span>
              <Chevron />
            </a>
          </li>
        )}
      </ul>
    </div>
  )
}

const Chevron = () => (
  <svg className="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
)
