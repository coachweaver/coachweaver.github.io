import { useEffect, useId, useRef, useState } from 'react'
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
import { seasonOf, upcomingSeasons } from '../sports/seasons'
import type { SportsDay } from '../sports/days'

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
  // Visitors can't read settings, so their directions use the built-in addresses.
  const settings = useSettings(!mode.guest)
  const saved = settings.status === 'ready' ? Object.fromEntries((settings.settings.venueAddresses ?? []).map((v) => [v.venue, v.address])) : {}
  const [place, setPlace] = useState<Place | null>(null)
  const canEdit = mode.can('leadCrew')
  const edits = useLiveQuery<SportsEdit>(collection(db, 'sportsEdits'), [])
  // Game day themes, one doc per date.
  const dayDocs = useLiveQuery<SportsDay>(collection(db, 'sportsDays'), [])
  const days = new Map(dayDocs.status === 'ready' ? dayDocs.data.map((x) => [x.id, x]) : [])
  const [editing, setEditing] = useState<ShownGame | 'new' | null>(null)
  const [f, setFilters] = useState<Omit<GameFilters, 'seasons'>>({ sport: '', homeAway: '' })
  // The list cross-fades when a filter changes, but never on the first load.
  const [changed, setChanged] = useState(false)
  const setF = (next: Omit<GameFilters, 'seasons'>) => {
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

  // For now the page shows only the season under way. When it ends, the next one takes its
  // place by itself (between seasons, the next one counts as current).
  const seasons = upcomingSeasons(games, today)
  const current = seasons.find((x) => x.current)
  const on = current ? [current.name] : []
  const sports = [...new Set(seasons.filter((x) => on.includes(x.name)).flatMap((x) => x.sports))].sort()
  const spans = seasons.map(({ name, first, last }) => ({ name, first, last }))
  const shown = filterSports(games, { ...f, seasons: on }, today, (g) => seasonOf(g, spans)) as ShownGame[]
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
              {filtered ? 'No games match these filters.' : 'No more games on the schedule this year.'}
            </p>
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
                          day={days.get(c.game.date)}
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
      {canEdit && (
        <GameEditSheet
          game={editing}
          sports={sports}
          uid={auth.currentUser?.uid ?? ''}
          gamesOn={(date) => games.filter((x) => x.date === date && x.status !== 'hidden').length}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

type TileProps = {
  card: GameCard<ShownGame>
  place: Place | null
  plan?: { id: string }
  day?: SportsDay
  onMaps: (p: Place) => void
  onEdit?: (g: ShownGame) => void
}

// One game night as a pit board: the header is the team's colour (deep cyan for girls, navy
// for boys and teams of everyone) with the start times as the biggest thing on it,
// JV over varsity. The logo's three lanes run under it. Then the opponent, the gym, and the
// way there: a filled Directions button for away games, the Pit Crew plan for home games.
function GameTile({ card, place, plan, day, onMaps, onEdit }: TileProps) {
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
        {(venue || day?.theme) && (
          <ul className="game-facts">
            {venue && (
              <li>
                <FactIcon kind="place" />
                <span className="visually-hidden">Place: </span>
                {venue}
              </li>
            )}
            {day?.theme && (
              <li className="theme">
                <FactIcon kind="theme" />
                <ThemeFact theme={day.theme} note={day.themeNote} />
              </li>
            )}
          </ul>
        )}
        {(place || plan || !off) && (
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
            {!off && (
              <a className="go-button tickets" href={TICKETS_URL} target="_blank" rel="noopener noreferrer" aria-label={`Buy tickets for ${what} (opens GoFan)`}>
                Buy tickets <span aria-hidden="true">↗</span>
              </a>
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

// Every game's tickets are sold on the school's GoFan page, so one link serves them all.
const TICKETS_URL = 'https://gofan.co/school/SC71182?utm_campaign=school-footer&utm_medium=referral&utm_source=maxpreps&utm_content=fixed'

const FACT_PATHS = {
  place: <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
  theme: <path d="M5.5 21V3.5M5.5 4h12l-3 4 3 4h-12" />,
}

function FactIcon({ kind }: { kind: keyof typeof FACT_PATHS }) {
  return (
    <svg className={`fact-icon ${kind}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {FACT_PATHS[kind]}
    </svg>
  )
}

// The day's theme. With a description, the theme is a button that opens a small bubble under
// it, in place, so nothing on a narrow card can cut it off. Tap again, tap anywhere else or
// press Escape to close it.
function ThemeFact({ theme, note }: { theme: string; note?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  if (!note?.trim()) {
    return (
      <span className="theme-name">
        <span className="visually-hidden">Theme: </span>
        {theme}
      </span>
    )
  }
  return (
    <span ref={ref} className="theme-fact">
      <button type="button" className="theme-name theme-button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="visually-hidden">Theme: </span>
        {theme}
        <svg className="theme-more" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 7.25V11" strokeLinecap="round" />
          <circle cx="8" cy="5" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <span id={id} className={`theme-tip${open ? ' open' : ''}`} role="note" inert={!open}>
        <span className="theme-tip-inner">
          <span className="theme-tip-bubble">{note}</span>
        </span>
      </span>
    </span>
  )
}
