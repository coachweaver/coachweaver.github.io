import { useState } from 'react'
import { collection, doc, query, type Timestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import { useSettings } from '../settings/useSettings'
import { MapsSheet } from '../sports/MapsSheet'
import { placeFor, type Place } from '../sports/maps'
import { plannedEventFor } from '../sports/gameOptions'
import type { PlanEvent } from '../../shared/types'
import { todayInSchool } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'
import { SportIcon } from '../sports/SportIcon'
import { mergeSchedule, STATUS_WORDS, type ShownGame, type SportsEdit } from '../sports/edits'
import { GameEditSheet } from '../sports/GameEditSheet'
import { auth } from '../firebase'
import { filterSports, groupByDay, groupByWeek, matchup, timeLine, weekLabel, type GameFilters } from '../sports/weeks'

type ScheduleDoc = { games?: SportsGame[]; generated?: string; syncedAt?: Timestamp; lastError?: string | null }

// "Mon, Dec 7, 3:02 PM", in the school's time zone.
const stamp = (t: Timestamp) =>
  t.toDate().toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })

const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
const dayNum = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Every GMC game, match and meet, from the athletic director's sheet, with the crew's hand
// edits laid over it. Officers and sponsors can edit a game or add one.
export function Sports() {
  const live = useLiveDoc<ScheduleDoc>(doc(db, 'sports', 'schedule'), [])
  const mode = useMode()
  const club = mode.can('viewEvents')
  // Club members see which home games already have a Pit Crew plan. Viewers can't read plans.
  const events = useLiveQuery<PlanEvent>(club ? query(collection(db, 'events')) : null, [club])
  const planned = club && events.status === 'ready' ? events.data : []
  const settings = useSettings()
  const saved = settings.status === 'ready' ? Object.fromEntries((settings.settings.venueAddresses ?? []).map((v) => [v.venue, v.address])) : {}
  const [place, setPlace] = useState<Place | null>(null)
  const canEdit = mode.can('editPlan')
  const edits = useLiveQuery<SportsEdit>(collection(db, 'sportsEdits'), [])
  const [editing, setEditing] = useState<ShownGame | 'new' | null>(null)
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
  const games = mergeSchedule(data?.games ?? [], edits.status === 'ready' ? edits.data : [], canEdit)

  if (games.length === 0) {
    return (
      <section className="empty">
        <h2 className="empty-title">No games yet</h2>
        <p className="empty-text">This page lists every GMC game, match and meet from the athletic director’s schedule. It fills in after the next daily update.</p>
      </section>
    )
  }

  const sports = [...new Set(games.map((g) => g.sport))].sort()
  const shown = filterSports(games, f, today) as ShownGame[]
  const weeks = groupByWeek(shown)
  const filtered = f.sport || f.homeAway

  return (
    <div className="stack sports">
      {canEdit && (
        <button className="button secondary" onClick={() => setEditing('new')}>
          Add a game
        </button>
      )}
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
                      {(d.games as ShownGame[]).map((g, i) => (
                        <li key={`${g.sport}-${g.opponent}-${i}`} className={`day-game${g.status !== 'scheduled' ? ` status-${g.status}` : ''}`}>
                          <SportIcon sport={g.sport} size="sm" />
                          <span className="day-game-text">
                            <span className="day-game-sport">
                              {g.sport}
                              {g.kind !== 'Game' && <span className="sports-kind"> · {g.kind}</span>}
                            </span>
                            <span className="sports-match">
                              <span className="match-text">{matchup(g)}</span>
                              <span className={`ha ${g.homeAway.toLowerCase()}`}>{g.homeAway}</span>
                              {g.status !== 'scheduled' && <span className={`game-status ${g.status}`}>{STATUS_WORDS[g.status]}</span>}
                            </span>
                            <span className="day-game-meta">
                              <strong>{timeLine(g)}</strong>
                              {g.venue && !/not listed/i.test(g.venue) ? ` · ${g.venue}` : ''}
                            </span>
                            {(() => {
                              // Home games never get directions: everyone knows the way to the Fire Pit.
                              const p = g.homeAway === 'Home' ? null : placeFor(g.venue, saved)
                              const plan = g.homeAway === 'Home' ? plannedEventFor(g, planned) : undefined
                              if (!p && !plan && !canEdit) return null
                              return (
                                <span className="day-game-actions">
                                  {p && (
                                    <button className="text-button small maps-button" onClick={() => setPlace(p)}>
                                      Open Maps
                                    </button>
                                  )}
                                  {plan && (
                                    <a className="plan-link" href={`#/events/${plan.id}`}>
                                      Pit Crew plan
                                    </a>
                                  )}
                                  {canEdit && (
                                    <button className="text-button small" onClick={() => setEditing(g)} aria-label={`Edit ${g.sport} ${matchup(g)} on ${dayNum(g.date)}`}>
                                      Edit{g.source !== 'synced' ? <span className="edited-note"> · {g.source === 'added' ? 'Added' : 'Edited'} by the crew</span> : null}
                                    </button>
                                  )}
                                </span>
                              )
                            })()}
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
        Last updated: {data?.syncedAt ? stamp(data.syncedAt) : data?.generated ? dayNum(data.generated) : 'not yet'}
        {data?.lastError ? '. The latest update didn’t come through, so this is the last good copy.' : ''}
      </p>
      <MapsSheet place={place} onClose={() => setPlace(null)} />
      {canEdit && <GameEditSheet game={editing} sports={sports} uid={auth.currentUser?.uid ?? ''} onClose={() => setEditing(null)} />}
    </div>
  )
}
