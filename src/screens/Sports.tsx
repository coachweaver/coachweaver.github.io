import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { todayInSchool } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'
import { SportIcon } from '../sports/SportIcon'
import { filterSports, groupByWeek, matchup, weekLabel, type GameFilters } from '../sports/weeks'

type ScheduleDoc = { games?: SportsGame[]; generated?: string; lastError?: string | null }

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
const dayNum = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Every GMC game, match and meet, from the athletic director's sheet. Read only.
export function Sports() {
  const live = useLiveDoc<ScheduleDoc>(doc(db, 'sports', 'schedule'), [])
  const [f, setF] = useState<GameFilters>({ sport: '', homeAway: '', showPast: false })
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
      <p className="hint">
        From the athletic director’s schedule{data?.generated ? `, updated ${dayNum(data.generated)}` : ''}.
        {data?.lastError ? ' The latest update didn’t come through, so this is the last good copy.' : ''}
      </p>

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
          <section key={w.start} className="segments" aria-label={weekLabel(w.start, today)}>
            <h2 className="phase-title">{weekLabel(w.start, today)}</h2>
            <ul className="game-days">
              {w.games.map((g, i) => {
                const firstOfDay = i === 0 || w.games[i - 1].date !== g.date
                return (
                  <li key={`${g.date}-${g.sport}-${g.opponent}-${i}`} className={`sports-row${g.date === today ? ' today' : ''}${g.date < today ? ' past' : ''}`}>
                    <span className="sports-date" aria-hidden={!firstOfDay}>
                      {firstOfDay && (
                        <>
                          <span className="sports-dow">{g.date === today ? 'Today' : dayName(g.date)}</span>
                          <span className="sports-day">{dayNum(g.date)}</span>
                        </>
                      )}
                    </span>
                    <span className="task-main">
                      <span className="task-title sports-title">
                        <SportIcon sport={g.sport} size="sm" />
                        {g.sport}
                        {g.kind !== 'Game' && <span className="sports-kind"> · {g.kind}</span>}
                      </span>
                      <span className="sports-match">
                        {matchup(g)}
                        <span className={`status ${g.homeAway === 'Home' ? 'status-good' : 'status-neutral'}`}>{g.homeAway}</span>
                      </span>
                      <span className="task-meta">
                        <span className="visually-hidden">{dayName(g.date)} {dayNum(g.date)}, </span>
                        {[g.time || 'Time not set', g.venue].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
