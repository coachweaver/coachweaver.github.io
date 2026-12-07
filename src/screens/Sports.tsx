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
import { SportGlyph } from '../sports/SportIcon'
import { sportTeam } from '../sports/sportKinds'
import { mergeSchedule, STATUS_WORDS, type ShownGame, type SportsEdit } from '../sports/edits'
import { GameEditSheet } from '../sports/GameEditSheet'
import { auth } from '../firebase'
import { combineLevels, filterSports, groupByDay, groupByWeek, matchup, splitTime, weekLabel, type GameCard, type GameFilters } from '../sports/weeks'
import { seasonNote, seasonOf, seasonShort, upcomingSeasons } from '../sports/seasons'

type ScheduleDoc = { games?: SportsGame[]; generated?: string; syncedAt?: Timestamp; lastError?: string | null }

// "Mon, Dec 7, 3:02 PM", in the school's time zone.
const stamp = (t: Timestamp) =>
  t.toDate().toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })

const dayLong = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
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
          <fieldset className="season-row">
            <legend className="visually-hidden">Seasons</legend>
            {seasons.map((x) => {
              const isOn = on.includes(x.name)
              return (
                <button
                  key={x.name}
                  type="button"
                  className={`season-toggle${isOn ? ' on' : ''}`}
                  aria-pressed={isOn}
                  aria-label={`${x.name}, ${seasonNote(x, today)}`}
                  disabled={isOn && on.length === 1}
                  onClick={() => toggleSeason(x.name)}
                >
                  <span className="season-mark" aria-hidden="true">{isOn ? '✓' : '+'}</span>
                  <span className="season-name">{x.name}</span>
                  <span className="season-note">{seasonShort(x, today)}</span>
                </button>
              )
            })}
          </fieldset>
        )}
        <div className="filter-row">
          <label className="visually-hidden" htmlFor="sport-filter">Sport</label>
          <select id="sport-filter" className="input" value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value })}>
            <option value="">{sports.length === 2 ? 'Both sports' : 'All sports'}</option>
            {sports.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
          <fieldset className="choices">
            <legend className="visually-hidden">Where</legend>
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
              <ol className="day-rows">
                {groupByDay(w.games).map((d) => (
                  <li key={d.date} className={`day-row${d.date === today ? ' today' : ''}`}>
                    <p className="day-row-date">
                      <span className="day-row-dow">{d.date === today ? 'Today' : dayLong(d.date)}</span>
                      <span className="day-row-num">{dayNum(d.date)}</span>
                    </p>
                    <ul className="game-tiles">
                      {combineLevels(d.games as ShownGame[]).map((c) => (
                        <GameTile
                          key={c.key}
                          card={c}
                          place={c.game.homeAway === 'Home' ? null : placeFor(c.game.venue, saved)}
                          plan={c.game.homeAway === 'Home' ? c.starts.map((x) => plannedEventFor(x.game, planned)).find(Boolean) : undefined}
                          onMaps={setPlace}
                          onEdit={canEdit ? setEditing : undefined}
                        />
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

type TileProps = {
  card: GameCard<ShownGame>
  place: Place | null
  plan?: { id: string }
  onMaps: (p: Place) => void
  onEdit?: (g: ShownGame) => void
}

// One game night as a pit board: the header is the team's colour (deep cyan for boys, navy
// for girls, Columbia for teams of everyone) with the start times as the biggest thing on it,
// JV over varsity. The logo's three lanes run under it. Then the opponent, the gym, and the
// way there: a filled Directions button for away games, the Pit Crew plan for home games.
function GameTile({ card, place, plan, onMaps, onEdit }: TileProps) {
  const g = card.game
  const team = sportTeam(g.sport)
  const venue = g.venue && !/not listed/i.test(g.venue) ? g.venue : ''
  const what = `${g.sport} ${matchup(g)}, ${dayNum(g.date)}`
  // One Edit per game on the card: a JV and varsity entry is one game with two starts.
  const games = card.starts.filter((x, i, all) => all.findIndex((y) => y.game === x.game) === i)
  const off = card.starts.every((x) => x.game.status === 'canceled')
  return (
    <li className={`game-tile ${team}${off ? ' status-canceled' : ''}${card.starts.every((x) => x.game.status === 'hidden') ? ' status-hidden' : ''}`}>
      <div className="game-tile-head">
        <SportGlyph sport={g.sport} className="game-tile-mark" />
        <p className="game-tile-top">
          <span className="game-tile-sport">
            {g.sport}
            {g.kind !== 'Game' ? ` · ${g.kind}` : ''}
          </span>
          <span className={`game-tile-where ${g.homeAway.toLowerCase()}`}>{g.homeAway}</span>
        </p>
        <dl className={`pit-times${card.starts.length > 1 ? ' two' : ''}`}>
          {card.starts.map((x, i) => {
            const t = splitTime(x.time)
            return (
              <div key={`${x.level}-${i}`} className={`pit-time${x.game.status !== 'scheduled' ? ` status-${x.game.status}` : ''}`}>
                <dt>{x.level || 'Start'}</dt>
                <dd>
                  {x.time ? (
                    <>
                      <span className="pit-clock">{t.clock}</span>
                      {t.half && <span className="pit-half">{t.half}</span>}
                    </>
                  ) : (
                    <span className="pit-unset">Time not set</span>
                  )}
                  {x.game.status !== 'scheduled' && <span className={`game-status ${x.game.status}`}>{STATUS_WORDS[x.game.status]}</span>}
                </dd>
              </div>
            )
          })}
        </dl>
      </div>
      <div className="game-tile-lanes" aria-hidden="true" />
      <div className="game-tile-body">
        <p className="game-tile-match">
          <span className="match-text">{matchup(g)}</span>
        </p>
        {venue && <p className="game-tile-venue">{venue}</p>}
        {(place || plan) && (
          <div className="game-tile-go">
            {place ? (
              <button type="button" className="go-button" onClick={() => onMaps(place)} aria-label={`Directions to ${venue || g.opponent}`}>
                Directions <span aria-hidden="true">↗</span>
              </button>
            ) : (
              plan && (
                <a className="go-button plan" href={`#/events/${plan.id}`} aria-label={`Pit Crew plan for ${what}`}>
                  Pit Crew plan <span aria-hidden="true">→</span>
                </a>
              )
            )}
          </div>
        )}
        {onEdit && (
          <div className="game-tile-edits">
            {games.map((x) => (
              <button key={x.game.baseKey} className="text-button small" onClick={() => onEdit(x.game)} aria-label={`Edit ${x.level ? `${x.level} ` : ''}${what}`}>
                Edit{games.length > 1 && x.level ? ` ${x.level}` : ''}
                {x.game.source !== 'synced' ? <span className="edited-note"> · {x.game.source === 'added' ? 'Added' : 'Edited'}</span> : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  )
}
