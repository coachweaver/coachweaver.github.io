import { useEffect, useMemo, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { doc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { callError } from '../lib/callError'
import { GameFace } from '../games/GameParts'
import type { Game } from '../games/gameLogic'
import { useGames } from '../games/useGames'
import { CHOICE_LABELS, NOTE_MAX, REASONS, REASON_LABELS, phaseOf, type Choice, type Reason } from '../../shared/speed'
import { castVote, dealCall, flushQueue, queuedFor, useCurrentSession, useMyPlay, useNow, type Session } from './speedData'
import { ChoiceIcon } from './ChoiceIcon'

// The player's side of Pep Rally Speed Dating: wait in the lobby, then rounds of 5 blind dates.
// Players never see a timer. They see how much of the bank they've reviewed.
export function SpeedPlay({ user }: { user: User }) {
  const s = useCurrentSession()
  const { games } = useGames()
  if (s.status === 'loading') return <p className="speed-wait">Loading…</p>
  if (s.status === 'error') return <Message title="Speed Dating didn’t load" text="Check your connection, then reload the page." />
  if (!s.data) return <Message title="No speed dating right now" text="When a sponsor opens a session, this page shows the lobby. Keep it open or come back with the link." />
  return <Session key={s.data.id} session={s.data} user={user} games={games} />
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="speed-message">
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </section>
  )
}

function Session({ session, user, games }: { session: Session; user: User; games: Game[] }) {
  const now = useNow()
  const phase = phaseOf(session, now)
  const { deals, votes, pending } = useMyPlay(session.id, user.uid)
  const [dealing, setDealing] = useState(false)
  const [error, setError] = useState<string>()
  const [exited, setExited] = useState(false)
  const [summaryDone, setSummaryDone] = useState<Set<string>>(() => new Set(JSON.parse(sessionStorage.getItem(`speedSeen-${session.id}`) ?? '[]')))
  const byId = useMemo(() => new Map(games.map((g) => [g.id, g])), [games])

  // Join once: the player record, and any votes this device still holds from before a refresh.
  useEffect(() => {
    setDoc(doc(db, 'speedSessions', session.id, 'players', user.uid), {
      uid: user.uid,
      name: user.displayName ?? '',
      joinedAt: serverTimestamp(),
      roundsCompleted: 0,
    }).catch(() => {})
    flushQueue(session.id, user.uid)
  }, [session.id, user.uid])

  // My choice for each game: what the server has, plus anything still queued on this device.
  const mine = useMemo(() => {
    const m = new Map<string, Choice>()
    for (const v of votes ?? []) m.set(v.gameId, v.choice)
    for (const v of queuedFor(session.id, user.uid)) if (!m.has(v.gameId)) m.set(v.gameId, v.choice)
    return m
  }, [votes, session.id, user.uid])
  const [local, setLocal] = useState<Map<string, Choice>>(new Map())
  const choiceOf = (id: string) => local.get(id) ?? mine.get(id)

  const deal = deals && deals.length ? deals[deals.length - 1] : null
  const openPos = deal ? deal.gameIds.findIndex((id) => !choiceOf(id)) : -1
  const reviewed = new Set([...mine.keys(), ...local.keys()]).size
  const progress = games.length ? Math.round((reviewed / games.length) * 100) : 0

  async function nextRound() {
    setDealing(true)
    setError(undefined)
    setExited(false)
    try {
      const r = (await dealCall({ sessionId: session.id })).data
      if (r.status === 'allSeen') setError('allSeen')
      if (r.status === 'timeUp' || r.status === 'ended') setError('timeUp')
    } catch (e) {
      setError(callError(e, 'The next round didn’t load. Try again.'))
    } finally {
      setDealing(false)
    }
  }

  // Start the first round as soon as the host starts (or straight away for a late joiner).
  const autoDealt = useRef(false)
  useEffect(() => {
    if (phase === 'live' && deals && deals.length === 0 && !autoDealt.current) {
      autoDealt.current = true
      nextRound()
    }
  }, [phase, deals])

  function finishSummary(then: 'again' | 'exit') {
    if (!deal) return
    const next = new Set(summaryDone).add(deal.id)
    setSummaryDone(next)
    sessionStorage.setItem(`speedSeen-${session.id}`, JSON.stringify([...next]))
    if (then === 'again') nextRound()
    else setExited(true)
  }

  const saving = pending ? <p className="speed-saving" role="status">Saving…</p> : null
  const total = (
    <div className="speed-progress">
      <div className="speed-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Game Bank reviewed">
        <span style={{ width: `${progress}%` }} />
      </div>
      <p>You’ve reviewed {progress}% of the Game Bank</p>
    </div>
  )

  if (phase === 'lobby') {
    // You are in the lobby, so it never reads 0, even before your join has been counted.
    const n = Math.max(1, session.playerCount ?? 1)
    return (
      <section className="speed-lobby" aria-labelledby="lobby-title">
        <p className="lobby-count">
          <span className="lobby-n">{n}</span>
          <span>{n === 1 ? 'player' : 'players'} in the lobby</span>
        </p>
        <h2 id="lobby-title">Waiting for the host to start</h2>
        <p>Each round deals you 5 games with the titles hidden. Read each card and pick one:</p>
        <ul className="lobby-votes">
          {(['keep', 'revise', 'scrap'] as Choice[]).map((c) => (
            <li key={c} className={`vote-pill ${c}`}>
              <ChoiceIcon choice={c} />
              {CHOICE_LABELS[c]}
            </li>
          ))}
        </ul>
      </section>
    )
  }

  if (deals === null || votes === null || games.length === 0) return <p className="speed-wait">Loading…</p>
  if (phase === 'ended' && deals.length === 0) {
    return <Message title="No speed dating right now" text="When a sponsor opens a session, this page shows the lobby. Keep it open or come back with the link." />
  }

  // A round in progress. It keeps going after time is up, until the host ends the session.
  if (deal && openPos >= 0 && phase !== 'ended') {
    const game = byId.get(deal.gameIds[openPos])
    if (!game) return <p className="speed-wait">Loading…</p>
    return (
      <>
        <DateCard
          key={game.id}
          game={game}
          round={deal.round}
          position={openPos}
          size={deal.gameIds.length}
          marks={deal.gameIds.map((id) => choiceOf(id))}
          onVote={(choice, reasons, note, seconds) => {
            setLocal(new Map(local).set(game.id, choice))
            castVote(session.id, { uid: user.uid, name: user.displayName ?? '', gameId: game.id, dealId: deal.id, choice, reasons, note, round: deal.round, position: openPos, seconds })
            if (openPos === deal.gameIds.length - 1) updateDoc(doc(db, 'speedSessions', session.id, 'players', user.uid), { roundsCompleted: increment(1) }).catch(() => {})
          }}
        />
        {saving}
      </>
    )
  }

  const timeUp = phase !== 'live' || error === 'timeUp'
  const timesUp = (
    <Message title="Time’s up. Thanks for playing!" text={`You reviewed ${reviewed} ${reviewed === 1 ? 'game' : 'games'}.`}>
      {saving}
    </Message>
  )

  // The round just ended: meet your dates.
  if (deal && !summaryDone.has(deal.id) && openPos < 0) {
    return (
      <section className="speed-summary" aria-labelledby="meet">
        <h2 id="meet">Meet your dates</h2>
        <ol className="speed-dates">
          {deal.gameIds.map((id) => {
            const c = choiceOf(id)
            return (
              <li key={id} className={`speed-date ${c ?? ''}`}>
                <span className="speed-date-title">{byId.get(id)?.title ?? 'A game'}</span>
                {c && (
                  <span className={`vote-pill ${c}`}>
                    <ChoiceIcon choice={c} />
                    {CHOICE_LABELS[c]}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        {total}
        {saving}
        {timeUp ? (
          <p className="speed-timeup">Time’s up. Thanks for playing! You reviewed {reviewed} {reviewed === 1 ? 'game' : 'games'}.</p>
        ) : error === 'allSeen' ? (
          <p className="speed-timeup">You’ve seen every game. Nice work!</p>
        ) : (
          <div className="speed-actions">
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button" onClick={() => finishSummary('again')} disabled={dealing} aria-busy={dealing}>
              {dealing ? 'Dealing…' : 'Play another round'}
            </button>
            <button className="button secondary" onClick={() => finishSummary('exit')} disabled={dealing}>
              Exit
            </button>
          </div>
        )}
      </section>
    )
  }

  if (timeUp) return timesUp
  if (error === 'allSeen') return <Message title="You’ve seen every game. Nice work!" text={`You reviewed ${reviewed} games.`}>{saving}</Message>

  return (
    <Message title={exited ? 'Thanks for playing!' : 'Ready for a round?'} text="Each round deals you 5 games with the titles hidden.">
      {total}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" onClick={nextRound} disabled={dealing} aria-busy={dealing}>
        {dealing ? 'Dealing…' : 'Play another round'}
      </button>
      {saving}
    </Message>
  )
}

// One blind date: the card, then Keep, Revise or Scrap. Revise and Scrap ask why, optionally.
function DateCard({ game, round, position, size, marks, onVote }: { game: Game; round: number; position: number; size: number; marks: (Choice | undefined)[]; onVote: (c: Choice, r: Reason[], note: string, seconds: number) => void }) {
  const shownAt = useRef(Date.now())
  const [asking, setAsking] = useState<Choice | null>(null)
  const [reasons, setReasons] = useState<Reason[]>([])
  const [note, setNote] = useState('')
  const cardRef = useRef<HTMLDivElement>(null)

  const seconds = () => Math.round((Date.now() - shownAt.current) / 1000)
  const pick = (c: Choice) => (c === 'keep' ? onVote('keep', [], '', seconds()) : setAsking(c))
  const next = () => asking && onVote(asking, reasons, note.trim().slice(0, NOTE_MAX), seconds())

  // Desktop shortcuts: 1 Keep, 2 Revise, 3 Scrap. Enter moves on from the reason picker.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea')
      if (asking) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          next()
        }
        return
      }
      if (typing) return
      const c = ({ '1': 'keep', '2': 'revise', '3': 'scrap' } as Record<string, Choice>)[e.key]
      if (c) {
        e.preventDefault()
        pick(c)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [asking])

  if (asking) {
    return (
      <section className="speed-card reasons" aria-labelledby="why" ref={cardRef} tabIndex={-1}>
        <DateCount round={round} position={position} marks={marks} />
        <div className="speed-why-head">
          <span className={`vote-pill ${asking}`}>
            <ChoiceIcon choice={asking} />
            {CHOICE_LABELS[asking]}
          </span>
          <h2 id="why" className="speed-why">{asking === 'scrap' ? 'Why scrap it?' : 'What needs work?'}</h2>
          <p className="hint">Optional. Pick any that fit.</p>
        </div>
        <div className="reason-chips" role="group" aria-labelledby="why">
          {REASONS.map((r) => (
            <label key={r} className="chip">
              <input type="checkbox" checked={reasons.includes(r)} onChange={(e) => setReasons(e.target.checked ? [...reasons, r] : reasons.filter((x) => x !== r))} />
              <span>{REASON_LABELS[r]}</span>
            </label>
          ))}
        </div>
        <label className="field">
          <span className="field-label">Anything else?</span>
          <input className="input" maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Works better as a relay" />
        </label>
        <div className="speed-buttons">
          <button className="button speed-next" onClick={next}>
            {position === size - 1 ? 'Finish the round' : 'Next date'}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="speed-card" aria-label={`Date ${position + 1} of ${size}`} ref={cardRef} tabIndex={-1}>
      <DateCount round={round} position={position} marks={marks} />
      <div className="speed-card-body">
        <GameFace game={game} compact />
      </div>
      <div className="speed-buttons vote-buttons">
        {(['keep', 'revise', 'scrap'] as Choice[]).map((c, i) => (
          <button key={c} className={`vote-button ${c}`} onClick={() => pick(c)} aria-keyshortcuts={String(i + 1)}>
            <ChoiceIcon choice={c} />
            {CHOICE_LABELS[c]}
          </button>
        ))}
      </div>
    </section>
  )
}

// Where you are in the round: Round N, then one slanted mark per date. Done dates fill with their
// vote colour, and the one you're on is outlined.
function DateCount({ round, position, marks }: { round: number; position: number; marks: (Choice | undefined)[] }) {
  return (
    <div className="speed-count">
      <span>Round {round}</span>
      <ol className="date-pips" role="img" aria-label={`Date ${position + 1} of ${marks.length}`}>
        {marks.map((c, i) => (
          <li key={i} className={`pip${c ? ` ${c}` : ''}${i === position ? ' now' : ''}`} aria-hidden="true" />
        ))}
      </ol>
      <span className="date-of">
        {position + 1} of {marks.length}
      </span>
    </div>
  )
}
