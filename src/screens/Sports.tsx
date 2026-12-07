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
import { seasonNote, seasonOf, upcomingSeasons } from '../sports/seasons'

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
  // Seasons start empty and mean "the current one" until someone switches a season on or off.
  const [f, setFilters] = useState<GameFilters & { seasonsChosen: boolean }>({ sport: '', homeAway: '', seasons: [], seasonsChosen: false })
  // The list cross-fades when a filter changes, but never on the first load.
  const [changed, setChanged] = useState(false)
  const setF = (next: GameFilters & { seasonsChosen: boolean }) => {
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

  // Only seasons still to come are offered. The one under way is on unless someone changed it.
  const seasons = upcomingSeasons(games, today)
  const current = seasons.find((x) => x.current)
  const on = f.seasonsChosen ? f.seasons.filter((n) => seasons.some((x) => x.name === n)) : current ? [current.name] : []
  const toggleSeason = (name: string) => {
    const next = on.includes(name) ? on.filter((n) => n !== name) : [...on, name]
    if (next.length === 0) return // one season always stays on
    const sportsLeft = seasons.filter((x) => next.includes(x.name)).flatMap((x) => x.sports)
    setF({ ...f, seasons: next, seasonsChosen: true, sport: sportsLeft.includes(f.sport) ? f.sport : '' })
  }
  const sports = [...new Set(seasons.filter((x) => on.includes(x.name)).flatMap((x) => x.sports))].sort()
  const spans = seasons.map(({ name, first, last }) => ({ name, first, last }))
  const shown = filterSports(games, { ...f, seasons: on }, today, (g) => seasonOf(g, spans)) as ShownGame[]
  const weeks = groupByWeek(shown)
  const filtered = f.sport || f.homeAway
  const nextOff = seasons.find((x) => !on.includes(x.name))

  return (
    <div className="stack sports">
      {canEdit && (
        <button className="button secondary" onClick={() => setEditing('new')}>
          Add a game
        </button>
      )}
      <div className="sports-filters">
        {seasons.length > 0 && (
          <fieldset className="choices">
            <legend>Seasons</legend>
            <div className="season-toggles">
              {seasons.map((x) => {
                const isOn = on.includes(x.name)
                return (
                  <button
                    key={x.name}
                    type="button"
                    className={`season-toggle${isOn ? ' on' : ''}`}
                    aria-pressed={isOn}
                    disabled={isOn && on.length === 1}
                    onClick={() => toggleSeason(x.name)}
                  >
                    <span className="season-name">
                      <span className="season-mark" aria-hidden="true">{isOn ? '✓' : '+'}</span>
                      {x.name}
                    </span>
                    <span className="season-note">{seasonNote(x, today)}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}
        <div className="field">
          <label className="field-label" htmlFor="sport-filter">Sport</label>
          <select id="sport-filter" className="input" value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value })}>
            <option value="">{sports.length === 2 ? 'Both sports' : 'All sports'}</option>
            {sports.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
        </div>
        <fieldset className="choices">
          <legend>Where</legend>
          <div className="segmented">
            {(['', 'Home', 'Away'] as const).map((h) => (
              <label key={h || 'both'} className="chip">
                <input type="radio" name="home-away" checked={f.homeAway === h} onChange={() => setF({ ...f, homeAway: h })} />
                <span>{h || 'Both'}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div key={`${f.sport}|${f.homeAway}|${on.join(',')}`} className={`sports-results${changed ? ' refreshed' : ''}`}>
        {weeks.length === 0 ? (
          <div className="empty compact">
            <p className="empty-text">
              {filtered ? 'No games match these filters.' : nextOff ? `No more ${on.join(' or ')} games. ${nextOff.name} is next.` : 'No more games on the schedule this year.'}
            </p>
            {filtered ? (
              <button className="button secondary" onClick={() => setF({ ...f, sport: '', homeAway: '' })}>
                Show all games
              </button>
            ) : (
              nextOff && (
                <button className="button secondary" onClick={() => toggleSeason(nextOff.name)}>
                  Show {nextOff.name}
                </button>
              )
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
