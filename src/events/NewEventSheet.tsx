import { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useSettings } from '../settings/useSettings'
import { go } from '../shell/useRoute'
import { checkNewEvent, newEventDoc, type NewEventDraft } from './newEvent'
import type { EventType } from '../../shared/types'
import { addSegments, segmentsFromEvent, useTemplates } from '../templates/data'
import { segmentsFromSnapshot } from '../templates/templateLogic'
import { useEvents } from './data'
import { doc } from 'firebase/firestore'
import { useLiveDoc, useLiveQuery } from '../lib/useFirestore'
import { mergeSchedule, type SportsEdit } from '../sports/edits'
import { todayInSchool } from '../../shared/milestones'
import type { SportsGame } from '../../shared/sports'
import { gameKey, gameLabel, gameTitle, settingsSport, to24h, upcomingGames } from '../sports/gameOptions'
import { startTimeOf, timeLine } from '../sports/weeks'
import { blankMeeting, checkMeeting, meetingFields, type MeetingDraft } from '../meetings/meeting'
import { MeetingFields } from '../meetings/MeetingFields'

type Kind = EventType | 'meeting'
const KINDS: { key: Kind; label: string }[] = [
  { key: 'pepRally', label: 'Pep rally' },
  { key: 'homeGame', label: 'Home game' },
  { key: 'meeting', label: 'Meeting' },
]

const blank: NewEventDraft = { type: 'pepRally', title: '', date: '', startTime: '', theme: '', goals: [''], sport: '', gameKey: '' }
// The picker's last option: a home game that isn't on the sports schedule.
const OFF_SCHEDULE = 'off'

export function NewEventSheet({ open, onClose, uid }: { open: boolean; onClose: () => void; uid: string }) {
  const settings = useSettings()
  const [d, setD] = useState<NewEventDraft>(blank)
  // A team meeting is its own small form: no goals, segments or countdown.
  const [kind, setKind] = useState<Kind>('pepRally')
  const [m, setM] = useState<MeetingDraft>(blankMeeting)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const sports = settings.status === 'ready' ? Object.keys(settings.settings.eventTypes.homeGame.phaseDefaultsBySport).sort() : []
  const problems = kind === 'meeting' ? checkMeeting(m) : checkNewEvent(d)
  const templates = useTemplates(open)
  const events = useEvents()
  const [startFrom, setStartFrom] = useState('blank')
  // Home games are picked from the sports schedule, which fills in the date, time, sport and title.
  const schedule = useLiveDoc<{ games?: SportsGame[] }>(open ? doc(db, 'sports', 'schedule') : null, [open])
  const edits = useLiveQuery<SportsEdit>(open ? collection(db, 'sportsEdits') : null, [open])
  // The schedule as people see it, hand edits included. Canceled, postponed and hidden games can't be picked.
  const merged = mergeSchedule(schedule.status === 'ready' ? schedule.data?.games ?? [] : [], edits.status === 'ready' ? edits.data : [], false)
  const games = upcomingGames(merged.filter((g) => g.status === 'scheduled'), todayInSchool())
  const [gamePick, setGamePick] = useState('')
  const offSchedule = gamePick === OFF_SCHEDULE || (schedule.status !== 'loading' && games.length === 0)
  // The most recent earlier event of the same type that has segments to copy.
  const last = events.status === 'ready' ? [...events.data].reverse().find((e) => e.type === d.type && (e.summary?.segmentsTotal ?? 0) > 0) : undefined
  const myTemplates = templates.status === 'ready' ? templates.data.filter((t) => t.type === d.type) : []

  function close() {
    setD(blank)
    setKind('pepRally')
    setM(blankMeeting())
    setStartFrom('blank')
    setGamePick('')
    setTried(false)
    setError(undefined)
    onClose()
  }

  async function create() {
    setTried(true)
    if (problems.length > 0 || settings.status !== 'ready') return
    setBusy(true)
    setError(undefined)
    if (kind === 'meeting') {
      try {
        await addDoc(collection(db, 'meetings'), { ...meetingFields(m), createdBy: uid, createdAt: serverTimestamp() })
        close()
      } catch {
        setError('The meeting didn’t save. Check your connection and try again.')
      } finally {
        setBusy(false)
      }
      return
    }
    try {
      const boxes = d.type === 'homeGame' ? settings.settings.eventTypes.homeGame.phaseDefaultsBySport[d.sport] : undefined
      const ref = await addDoc(collection(db, 'events'), { ...newEventDoc(d, boxes, uid), createdAt: serverTimestamp() })
      const homeGame = d.type === 'homeGame'
      const tpl = myTemplates.find((t) => `tpl:${t.id}` === startFrom)
      const segs = tpl ? segmentsFromSnapshot(tpl.segments, homeGame) : startFrom === 'last' && last ? await segmentsFromEvent(last.id, homeGame) : []
      await addSegments(ref.id, segs, uid)
      close()
      go(`events/${ref.id}`)
    } catch {
      setError('The event didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const set = (patch: Partial<NewEventDraft>) => setD({ ...d, ...patch })

  function pickGame(value: string) {
    setGamePick(value)
    const g = games.find((x) => gameKey(x) === value)
    if (!g) {
      set({ gameKey: '', date: '', startTime: '', sport: '' })
      return
    }
    // Keep a title someone typed. Replace one the picker wrote.
    const autoTitle = !d.title.trim() || games.some((x) => gameTitle(x) === d.title)
    set({
      gameKey: value,
      date: g.date,
      startTime: to24h(startTimeOf(g)),
      sport: settingsSport(g.sport, sports),
      ...(autoTitle ? { title: gameTitle(g) } : {}),
    })
  }
  const picked = games.find((x) => gameKey(x) === gamePick)

  return (
    <Sheet
      open={open}
      title="New event"
      onClose={close}
      busy={busy}
      footer={
        <>
          {tried && problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" onClick={create} disabled={busy} aria-busy={busy}>
            {busy ? 'Creating…' : kind === 'meeting' ? 'Create meeting' : 'Create event'}
          </button>
        </>
      }
    >
      <fieldset className="choices">
        <legend>Type</legend>
        <div className="chips three">
          {KINDS.map(({ key, label }) => (
            <label key={key} className="chip">
              <input
                type="radio"
                name="event-type"
                checked={kind === key}
                onChange={() => {
                  setKind(key)
                  if (key !== 'meeting') setD({ ...d, type: key, gameKey: '', date: '', startTime: '', sport: '' })
                  setGamePick('')
                  setStartFrom('blank')
                  setTried(false)
                }}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind === 'meeting' ? (
        <>
          <p className="hint">Only the crew sees meetings, not the rest of the school.</p>
          <MeetingFields d={m} set={(p) => setM({ ...m, ...p })} />
        </>
      ) : (
      <>

      {(myTemplates.length > 0 || last) && (
        <div className="field">
          <label className="field-label" htmlFor="start-from">Start from</label>
          <select id="start-from" className="input" value={startFrom} onChange={(e) => setStartFrom(e.target.value)}>
            <option value="blank">A blank plan</option>
            {last && <option value="last">Copy {last.title}</option>}
            {myTemplates.map((t) => (
              <option key={t.id} value={`tpl:${t.id}`}>
                Template: {t.name} ({t.segments.length} segments)
              </option>
            ))}
          </select>
          {startFrom !== 'blank' && <p className="hint">Segments come over without dates or people, and each starts Not ready.</p>}
        </div>
      )}

      {d.type === 'homeGame' && !offSchedule && (
        <div className="field">
          <label className="field-label" htmlFor="game-pick">Game</label>
          <select id="game-pick" className="input" value={gamePick} onChange={(e) => pickGame(e.target.value)}>
            <option value="">Pick a game from the schedule</option>
            {games.map((g) => {
              // One plan per game: a game that already has one can't be picked again.
              const taken = events.status === 'ready' && events.data.some((e) => e.gameKey === gameKey(g))
              return (
                <option key={gameKey(g)} value={gameKey(g)} disabled={taken}>
                  {gameLabel(g)}{taken ? ' (already planned)' : ''}
                </option>
              )
            })}
            <option value={OFF_SCHEDULE}>A game that isn’t on the schedule</option>
          </select>
          {picked && (
            <p className="hint">
              {[!picked.time && !picked.team ? 'No start time on the schedule yet' : /^\d/.test(timeLine(picked)) ? `Starts ${timeLine(picked)}` : timeLine(picked), picked.venue].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      )}

      {d.type === 'homeGame' && (offSchedule || (picked && !d.sport)) && (
        <fieldset className="choices">
          <legend>{picked ? 'Closest game format' : 'Sport'}</legend>
          <div className="chips">
            {sports.map((sp) => (
              <label key={sp} className="chip">
                <input type="radio" name="event-sport" checked={d.sport === sp} onChange={() => set({ sport: sp })} />
                <span>{sp}</span>
              </label>
            ))}
          </div>
          <p className="hint">Sets the starting minutes for each part of the game. You can change them on the event.</p>
        </fieldset>
      )}

      <label className="field">
        <span className="field-label">Title</span>
        <input
          className="input"
          value={d.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder={d.type === 'pepRally' ? 'Homecoming pep rally' : 'Senior night'}
          autoComplete="off"
        />
      </label>

      {(d.type === 'pepRally' || offSchedule) && (
        <div className="field-row">
          <label className="field">
            <span className="field-label">Date</span>
            <input className="input" type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Start time (optional)</span>
            <input className="input" type="time" value={d.startTime} onChange={(e) => set({ startTime: e.target.value })} />
          </label>
        </div>
      )}
      {d.type === 'homeGame' && gamePick === OFF_SCHEDULE && games.length > 0 && (
        <button className="text-button" onClick={() => pickGame('')}>
          Pick from the schedule instead
        </button>
      )}

      <label className="field">
        <span className="field-label">Theme (optional)</span>
        <input className="input" value={d.theme} onChange={(e) => set({ theme: e.target.value })} autoComplete="off" />
      </label>

      <fieldset className="choices">
        <legend>Goals (1 to 3)</legend>
        <p className="hint">What should the crowd feel or do? The Crew Chief plans every question from these.</p>
        {d.goals.map((g, i) => (
          <div key={i} className="goal-row">
            <label className="visually-hidden" htmlFor={`goal-${i}`}>
              Goal {i + 1}
            </label>
            <input
              id={`goal-${i}`}
              className="input"
              value={g}
              onChange={(e) => set({ goals: d.goals.map((x, j) => (j === i ? e.target.value : x)) })}
              placeholder={i === 0 ? 'Every grade cheers at least once' : ''}
              autoComplete="off"
            />
            {d.goals.length > 1 && (
              <button className="text-button" onClick={() => set({ goals: d.goals.filter((_, j) => j !== i) })}>
                Remove
              </button>
            )}
          </div>
        ))}
        {d.goals.length < 3 && (
          <button className="text-button add" onClick={() => set({ goals: [...d.goals, ''] })}>
            Add a goal
          </button>
        )}
      </fieldset>
      </>
      )}
    </Sheet>
  )
}
