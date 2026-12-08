import { useMemo, useState } from 'react'
import { usePeople, type Person } from '../events/data'
import { Avatar } from '../people/Avatar'
import { usePhotos } from '../people/photos'
import { TEAM_CLASS } from '../tasks/TaskRow'
import { TEAMS, teamsOf, type Team } from '../../shared/types'

const LEVELS: { key: string; title: string; note: string }[] = [
  { key: 'sponsor', title: 'Sponsors', note: 'Run the club. They sign off on events and set roles.' },
  { key: 'officer', title: 'Officers', note: 'Plan and edit every event, and lead the teams.' },
  { key: 'member', title: 'Members', note: 'Run segments, take tasks and bring the energy.' },
]

const TEAM_NOTES: Record<Team, string> = {
  Production: 'Sound, music, mics and the run of show.',
  'Game Masters': 'Run the games: setup, rules and reset.',
  Promo: 'Posters, posts and getting the word out.',
}

const grade = (g?: number | null) => (g ? `${g}th grade` : null)

// Who everyone in the club is: their photo, name, club title, level (role), grade and teams.
export function WhosWho() {
  const people = usePeople()
  const photos = usePhotos()
  const [team, setTeam] = useState<Team | 'all'>('all')
  const club = useMemo(
    () => people.list.filter((p) => p.active !== false && (p.onRoster || p.role === 'sponsor')).sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [people.list],
  )
  const shown = team === 'all' ? club : club.filter((p) => teamsOf(p).includes(team))

  if (people.status === 'loading') return null
  if (club.length <= 1) {
    return (
      <section className="empty">
        <h2 className="empty-title">The crew shows up here</h2>
        <p className="empty-text">Who’s Who lists everyone in the club with their role and teams. A sponsor adds people from My stuff, Roster.</p>
        <a className="button secondary" href="#/mine/roster">Open the roster</a>
      </section>
    )
  }

  return (
    <div className="stack whos-who">
      <p className="sheet-note">Everyone in Pit Crew, what they do and which teams they’re on. Add your photo in Settings.</p>
      <div className="team-filter" role="group" aria-label="Show a team">
        {(['all', ...TEAMS] as const).map((t) => (
          <button key={t} className={`team-filter-chip ${t === 'all' ? '' : TEAM_CLASS[t]}`} aria-pressed={team === t} onClick={() => setTeam(t)}>
            {t === 'all' ? `Everyone ${club.length}` : `${t} ${club.filter((p) => teamsOf(p).includes(t)).length}`}
          </button>
        ))}
      </div>
      {team !== 'all' && <p className="hint">{TEAM_NOTES[team]}</p>}

      {LEVELS.map((l) => {
        const list = shown.filter((p) => (l.key === 'member' ? p.role !== 'sponsor' && p.role !== 'officer' : p.role === l.key))
        if (list.length === 0) return null
        return (
          <section key={l.key} className="who-group" aria-labelledby={`who-${l.key}`}>
            <div className="who-group-head">
              <h2 id={`who-${l.key}`} className="section-title">
                {l.title} <span className="count">{list.length}</span>
              </h2>
              <p className="hint">{l.note}</p>
            </div>
            <ul className="who-list">
              {list.map((p) => (
                <PersonCard key={p.id} p={p} photo={photos.get(p.id)} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function PersonCard({ p, photo }: { p: Person; photo?: string }) {
  const teams = teamsOf(p)
  const line = [p.title, grade(p.grade)].filter(Boolean).join(' · ')
  return (
    <li className="who-card">
      <Avatar name={p.displayName} photo={photo} team={teams[0]} size={56} />
      <div className="who-main">
        <span className="who-name">{p.displayName}</span>
        {line && <span className="who-line">{line}</span>}
        {teams.length > 0 && (
          <span className="who-teams">
            {teams.map((t) => (
              <span key={t} className={`team-tag ${TEAM_CLASS[t]}`}>
                {t}
              </span>
            ))}
          </span>
        )}
      </div>
    </li>
  )
}
