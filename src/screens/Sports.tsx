import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { todayInSchool } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'
import { SportIcon } from '../sports/SportIcon'
import { filterSports, groupByDay, groupByWeek, matchup, weekLabel, type GameFilters } from '../sports/weeks'

type ScheduleDoc = { games?: SportsGame[]; generated?: string; lastError?: string | null }

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
const dayNum = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Every GMC game, match and meet, from the athletic director's sheet. Read only.
export function Sports() {
  const live = useLiveDoc<ScheduleDoc>(doc(db, 'sports', 'schedule'), [])
  const [f, setFilters] = useState<GameFilters>({ sport: '', homeAway: '', showPast: false })
  // The list cross-fades when a filter changes, but never on the first load.
  const [changed, setChanged] = useState(false)
  const setF = (next: GameFilters) => {
    setFilters(next)
    setChanged(true)
  }
  const today = todayInSchool()

  if (live.status === 'loading') return null
  const data = live.status === 'ready' ? live.data : null
  const games = data?.games ?? []

  if (games.length === 0) {
    return (
      <section className="empty">
        <h2 className="empty-title">No games yet</h2>
        <p className="empty-text">This page lists every GMC game, match and meet from the athletic director’s schedule. It fills in after the next daily update.</p>
      </section>
    )
  }

  const sports = [...new Set(games.map((g) => g.sport))].sort()
  const shown = filterSports(games, f, today)
  const weeks = groupByWeek(shown)
  const filtered = f.sport || f.homeAway

  return (
    <div className="stack sports">
      <div className="sports-filters">
        <div className="field">
          <label className="field-label" htmlFor="sport-filter">Sport</label>
          <select id="sport-filter" className="input" value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value })}>
            <option value="">All sports</option>
            {sports.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <fieldset className="choices">
          <legend>Where</legend>
          <div className="segmented">
            {(['', 'Home', 'Away'] as const).map((h) => (
              <label key={h || 'all'} className="chip">
                <input type="radio" name="home-away" checked={f.homeAway === h} onChange={() => setF({ ...f, homeAway: h })} />
                <span>{h || 'All'}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={f.showPast} onChange={(e) => setF({ ...f, showPast: e.target.checked })} />
          <span>Show past games</span>
        </label>
      </div>

      <div key={`${f.sport}|${f.homeAway}|${f.showPast}`} className={`sports-results${changed ? ' refreshed' : ''}`}>
        {weeks.length === 0 ? (
          <div className="empty compact">
            <p className="empty-text">{filtered ? 'No games match these filters.' : 'No more games on the schedule this year.'}</p>
            {filtered && (
              <button className="button secondary" onClick={() => setF({ ...f, sport: '', homeAway: '' })}>
                Show all games
              </button>
            )}
          </div>
        ) : (
          weeks.map((w) => (
            <section key={w.start} className="sports-week" aria-labelledby={`week-${w.start}`}>
              <h2 id={`week-${w.start}`} className="phase-title">{weekLabel(w.start, today)}</h2>
              <ol className="day-list">
                {groupByDay(w.games).map((d) => (
                  <li key={d.date} className={`day-card${d.date === today ? ' today' : ''}${d.date < today ? ' past' : ''}`}>
                    <p className="day-date">
                      <span className="day-dow">{d.date === today ? 'Today' : dayName(d.date)}</span>
                      <span className="day-num">{dayNum(d.date)}</span>
                    </p>
                    <ul className="day-games">
                      {d.games.map((g, i) => (
                        <li key={`${g.sport}-${g.opponent}-${i}`} className="day-game">
                          <SportIcon sport={g.sport} size="sm" />
                          <span className="day-game-text">
                            <span className="day-game-sport">
                              {g.sport}
                              {g.kind !== 'Game' && <span className="sports-kind"> · {g.kind}</span>}
                            </span>
                            <span className="sports-match">
                              {matchup(g)}
                              <span className={`status ${g.homeAway === 'Home' ? 'status-good' : 'status-neutral'}`}>{g.homeAway}</span>
                            </span>
                            <span className="day-game-meta">{[g.time || 'Time not set', g.venue].filter(Boolean).join(' · ')}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </section>
          ))
        )}
      </div>

      <p className="hint sports-source">
        From the athletic director’s schedule{data?.generated ? `, updated ${dayNum(data.generated)}` : ''}.
        {data?.lastError ? ' The latest update didn’t come through, so this is the last good copy.' : ''}
      </p>
    </div>
  )
}
