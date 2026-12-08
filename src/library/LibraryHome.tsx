import type { ReactNode } from 'react'
import { collection, doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import { usePeople } from '../events/data'
import { useAllGames } from '../games/crewGames'
import { mergeSchedule, type SportsEdit, type ShownGame } from '../sports/edits'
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

function whenText(g: ShownGame, today: string) {
  const d = new Date(`${g.date}T12:00:00Z`)
  const tomorrow = new Date(`${today}T12:00:00Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const day =
    g.date === today
      ? 'Today'
      : g.date === tomorrow.toISOString().slice(0, 10)
        ? 'Tomorrow'
        : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })
  return g.time ? `${day}, ${g.time}` : day
}

// The Library's front door: the sports schedule up top with the next game, then one large
// button for each part of the Library.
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

  return (
    <div className="lib-home">
      <a className="lib-hero" href="#/library/schedule">
        <span className="lib-hero-top">
          <span className="lib-hero-label">Sports schedule</span>
          <span className="lib-hero-go" aria-hidden="true">
            <Chevron />
          </span>
        </span>
        {schedule.status === 'loading' ? (
          <span className="lib-hero-line">Loading the next game…</span>
        ) : next ? (
          <>
            <span className="lib-hero-kicker">Next game</span>
            <span className="lib-hero-game">
              <SportGlyph sport={next.sport} className="lib-hero-glyph" />
              <span className="lib-hero-text">
                <span className="lib-hero-sport">
                  {next.team ? `${next.team} ` : ''}
                  {next.sport}
                </span>
                <span className="lib-hero-match">{matchup(next)}</span>
              </span>
            </span>
            <span className="lib-hero-when">
              <span>{whenText(next, today)}</span>
              <span className={`lib-hero-where${next.homeAway === 'Home' ? ' home' : ''}`}>{next.homeAway}</span>
            </span>
            {days.get(next.date)?.theme && <span className="lib-hero-theme">Theme: {days.get(next.date)!.theme}</span>}
            {nextHome && (
              <span className="lib-hero-line">
                Next home game: {nextHome.sport} {matchup(nextHome)}, {whenText(nextHome, today)}
              </span>
            )}
          </>
        ) : (
          <span className="lib-hero-line">No games on the schedule right now. Tap to see the season.</span>
        )}
      </a>

      <div className="lib-tiles">
        <Tile href="#/library/games" tone="green" title="Game Bank" text={bank.status === 'ready' && bank.games.length > 0 ? `${bank.games.length} games to run${drafts ? `, ${drafts} ${drafts === 1 ? 'draft' : 'drafts'} waiting` : ''}. Add your own.` : 'Games to run at rallies and breaks. Add your own.'} icon={<GamesIcon />} />
        <Tile href="#/library/playbook" tone="gold" title="Playbook" text={playbook.status === 'ready' && playbook.data.length > 0 ? `${playbook.data.length} saved. Ideas, themes, chants and the archive.` : 'Ideas, themes, chants and the archive.'} icon={<BookIcon />} />
        <Tile href="#/library/who" tone="sky" title="Who’s Who" text={crewCount ? `The ${crewCount} people in Pit Crew, their roles and teams.` : 'Everyone in Pit Crew, their roles and teams.'} icon={<PeopleIcon />} />
        <Tile href="#/library/guide" tone="teal" title="Guide" text="How Pit Crew plans, from kickoff to debrief." icon={<CompassIcon />} />
        {host && mode.can('manageClub') && <Tile href="#/library/speed" tone="pink" title="Speed dating" text="Run a session and read the results. Sponsors only." icon={<HeartIcon />} />}
      </div>
    </div>
  )
}

function Tile({ href, tone, title, text, icon }: { href: string; tone: string; title: string; text: string; icon: ReactNode }) {
  return (
    <a className={`lib-tile tone-${tone}`} href={href}>
      <span className="lib-tile-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="lib-tile-title">{title}</span>
      <span className="lib-tile-text">{text}</span>
    </a>
  )
}

const svg = (children: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
)
const Chevron = () => svg(<path d="M9 5l7 7-7 7" />)
// A trophy: the games people win.
const GamesIcon = () => svg(<><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" /></>)
const BookIcon = () => svg(<><path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h10M9 8h5" /></>)
const PeopleIcon = () => svg(<><circle cx="9" cy="8" r="3.2" /><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5M16 5.2a3 3 0 0 1 0 5.6M18 14.4c1.6.7 2.6 2.2 3 4.6" /></>)
const CompassIcon = () => svg(<><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>)
const HeartIcon = () => svg(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />)
