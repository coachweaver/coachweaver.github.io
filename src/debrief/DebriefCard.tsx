import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { useMode } from '../shell/ModeContext'
import { formatEventDate } from '../lib/dates'
import { callError } from '../lib/callError'
import { addDays } from '../../shared/milestones'
import { MIN_ANSWERS, QUESTIONS, SCORE_KEYS, TEXT_MAX, averages, debriefWindow, windowState, type ScoreKey } from '../../shared/debrief'
import type { PlanEvent } from '../../shared/types'

type Props = { eventId: string; event: PlanEvent; rallyMin: number; closeDays: number; uid: string }
type Draft = { q1?: number; q2?: number; q3?: number; best: string; change: string }

const ENDS: Record<ScoreKey, [string, string]> = {
  q1: ['Flat', 'Loudest'],
  q2: ['Not ready', 'Fully ready'],
  q3: ['Rough', 'Smooth'],
}

const submitCall = httpsCallable<Record<string, unknown>, { count: number; resultsOpen: boolean }>(functions, 'submitDebrief')

// One live document, or nothing while `path` is null (so we never ask for one the rules would refuse).
function useDocData<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T | null }>({ path: null })
  useEffect(() => {
    if (!path) return
    return onSnapshot(
      doc(db, path),
      (snap) => setState({ path, data: snap.exists() ? (snap.data() as T) : null }),
      () => setState({ path, data: null }),
    )
  }, [path])
  return state.path === path ? state.data : undefined
}

function useNow(everyMs = 60000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

// After the event: members answer 3 scores and 2 short questions. Nobody sees results until 3 have.
export function DebriefCard({ eventId, event, rallyMin, closeDays, uid }: Props) {
  const mode = useMode()
  const now = useNow()
  const state = windowState(debriefWindow(event, rallyMin, closeDays), now)
  const canAnswer = mode.can('submitDebrief')
  const base = `events/${eventId}`

  const countDoc = useDocData<{ count: number }>(state === 'notYet' ? null : `${base}/debrief/count`)
  const count = countDoc === undefined ? undefined : countDoc?.count ?? 0
  const mine = useDocData<object>(canAnswer && state !== 'notYet' ? `${base}/debriefSubmissions/${uid}` : null)
  const open = count !== undefined && count >= MIN_ANSWERS
  const scores = useDocData<{ count: number; sums: Record<ScoreKey, number> }>(open ? `${base}/debrief/scores` : null)
  const comments = useDocData<{ best: string[]; change: string[] }>(open && mode.can('markOwnTaskDone') ? `${base}/debrief/comments` : null)

  const [draft, setDraft] = useState<Draft>({ best: '', change: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [thanks, setThanks] = useState(false)

  if (state === 'notYet' || count === undefined) return null
  const answered = !!mine
  const closeDay = formatEventDate(addDays(event.date, closeDays))
  const showForm = canAnswer && state === 'open' && mine === null && !thanks

  async function submit() {
    if (SCORE_KEYS.some((k) => draft[k] === undefined)) {
      setError('Pick a number from 1 to 5 for each of the first three questions.')
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      await submitCall({ eventId, ...draft })
      setThanks(true)
    } catch (e) {
      setError(callError(e, 'That didn’t send. Check your connection and try again.'))
    } finally {
      setBusy(false)
    }
  }

  const avg = scores ? averages(scores.sums, scores.count) : null

  return (
    <section className="card debrief" aria-labelledby="debrief-heading">
      <div className="debrief-head">
        <h2 id="debrief-heading" className="card-title">
          Debrief
        </h2>
        <p className="hint">
          {state === 'open' ? `Open until the end of ${closeDay}` : 'Closed'} · {count} {count === 1 ? 'member' : 'members'} answered
          {answered ? ', including you' : ''}
        </p>
      </div>

      {thanks && (
        <p className="success" role="status">
          Thanks. Your answers are in, with no name attached.
        </p>
      )}

      {showForm && (
        <div className="debrief-form">
          <p className="hint">Anonymous. Nobody, sponsors included, can see who wrote what. About 1 minute.</p>
          {SCORE_KEYS.map((k) => (
            <fieldset key={k} className="choices">
              <legend>{QUESTIONS[k]}</legend>
              <div className="chips scale">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="chip">
                    <input type="radio" name={`debrief-${k}`} checked={draft[k] === n} onChange={() => setDraft({ ...draft, [k]: n })} />
                    <span>{n}</span>
                  </label>
                ))}
              </div>
              <div className="scale-ends" aria-hidden="true">
                <span>{ENDS[k][0]}</span>
                <span>{ENDS[k][1]}</span>
              </div>
            </fieldset>
          ))}
          {(['best', 'change'] as const).map((k) => (
            <label key={k} className="field">
              <span className="field-label">
                {QUESTIONS[k]} <span className="optional">Optional</span>
              </span>
              <textarea className="input textarea" maxLength={TEXT_MAX} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </label>
          ))}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" onClick={submit} disabled={busy} aria-busy={busy}>
            {busy ? 'Sending…' : 'Send answers'}
          </button>
        </div>
      )}

      {open && avg ? (
        <div className="debrief-results">
          <ul className="score-list">
            {SCORE_KEYS.map((k) => (
              <li key={k} className="score-row">
                <span className="score-q">{QUESTIONS[k]}</span>
                <span className="score-num">
                  {avg[k].toFixed(1)}
                  <span className="score-of"> of 5</span>
                </span>
                <span className="score-bar" aria-hidden="true">
                  <span style={{ width: `${(avg[k] / 5) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          {comments &&
            (['best', 'change'] as const).map((k) => (
              <div key={k} className="comment-group">
                <h3 className="comment-q">{QUESTIONS[k]}</h3>
                {comments[k].length ? (
                  <ul className="comment-list">
                    {comments[k].map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">Nobody wrote an answer to this one.</p>
                )}
              </div>
            ))}
          {!comments && !mode.can('markOwnTaskDone') && <p className="hint">Averages only. Written answers stay inside the club.</p>}
        </div>
      ) : (
        !showForm && (
          <p className="hint">
            {state === 'closed'
              ? `This debrief closed with ${count} ${count === 1 ? 'answer' : 'answers'}. Results need at least ${MIN_ANSWERS}, so they stay hidden.`
              : `Results show once ${MIN_ANSWERS} members answer, so no one’s answers can be picked out.`}
          </p>
        )
      )}
    </section>
  )
}
