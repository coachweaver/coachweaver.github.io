import { useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'

const auth_uid = () => auth.currentUser?.uid ?? ''
import { ConfirmSheet } from '../components/ConfirmSheet'
import { Sheet } from '../components/Sheet'
import { GameFace, GameSourceNote } from '../games/GameParts'
import { useGames } from '../games/useGames'
import {
  CHOICES,
  CHOICE_LABELS,
  DEFAULT_LENGTH_MIN,
  MIN_REVIEWS,
  REASON_LABELS,
  VERDICT_LABELS,
  clockText,
  msLeft,
  pct,
  phaseOf,
  summaryCsv,
  votesCsv,
  type Choice,
  type FullVote,
  type GameResult,
  type Verdict,
} from '../../shared/speed'
import { ChoiceIcon } from './ChoiceIcon'
import { useCurrentSession, useNow, usePlayerCount, useSessions, withMs, type Session } from './speedData'
import { useOverrides, useResults, useVotes } from './useResults'

// The Library's Speed Dating page, for sponsors: run a session, then read what the crew decided.
export function SpeedHost({ user }: { user: User }) {
  const current = useCurrentSession()
  const sessions = useSessions(true)
  const [pick, setPick] = useState<string | 'all'>('all')
  const list = sessions.status === 'ready' ? sessions.data.map(withMs) : []

  return (
    <div className="stack speed-host">
      {current.status === 'ready' && <SessionPanel session={current.data} uid={user.uid} />}
      {list.length > 0 && <Results sessions={list} pick={pick} setPick={setPick} />}
    </div>
  )
}

function SessionPanel({ session, uid }: { session: Session | null; uid: string }) {
  const now = useNow()
  const [length, setLength] = useState(DEFAULT_LENGTH_MIN)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [copied, setCopied] = useState(false)
  const phase = session ? phaseOf(session, now) : 'ended'
  const players = usePlayerCount(session?.id ?? null)
  const link = `${location.origin}${location.pathname}#/speed`

  async function run(f: () => Promise<unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await f()
      setConfirmEnd(false)
    } catch {
      setError('That didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const open = () =>
    run(() => addDoc(collection(db, 'speedSessions'), { status: 'lobby', lengthMin: length, createdBy: uid, createdAt: serverTimestamp(), startedAt: null, playerCount: 0 }))
  const start = () => run(() => updateDoc(doc(db, 'speedSessions', session!.id), { status: 'live', startedAt: serverTimestamp() }))
  const end = () => run(() => updateDoc(doc(db, 'speedSessions', session!.id), { status: 'ended', endedAt: serverTimestamp() }))

  if (!session || phase === 'ended') {
    return (
      <section className="card speed-panel" aria-labelledby="sd-title">
        <h2 id="sd-title" className="card-title">Pep Rally Speed Dating</h2>
        <p className="sheet-note">Everyone reviews the Game Bank on their phones, 5 games at a time with the titles hidden, and marks each one Keep, Revise or Scrap. Results land below.</p>
        <div className="field">
          <label className="field-label" htmlFor="sd-length">Session length</label>
          <div className="num-row">
            <input id="sd-length" className="input num" inputMode="numeric" pattern="[0-9]*" value={length} onChange={(e) => setLength(Math.min(30, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))} />
            <span className="suffix">min</span>
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" onClick={open} disabled={busy} aria-busy={busy}>
          {busy ? 'Opening…' : 'Open a session'}
        </button>
      </section>
    )
  }

  return (
    <section className={`card speed-panel ${phase}`} aria-labelledby="sd-title">
      <div className="speed-panel-head">
        <h2 id="sd-title" className="card-title">Pep Rally Speed Dating</h2>
        <span className={`status ${phase === 'lobby' ? 'status-neutral' : phase === 'live' ? 'status-good' : 'status-warn'}`}>
          {phase === 'lobby' ? 'Lobby' : phase === 'live' ? 'Live' : 'Time’s up'}
        </span>
      </div>
      <dl className="speed-stats">
        <div>
          <dt>Players</dt>
          <dd>{players ?? session.playerCount ?? 0}</dd>
        </div>
        <div>
          <dt>{phase === 'lobby' ? 'Length' : 'Time left'}</dt>
          <dd>{phase === 'lobby' ? `${session.lengthMin} min` : clockText(msLeft(session, now))}</dd>
        </div>
      </dl>

      <div className="speed-share">
        <p className="field-label">Players open</p>
        <div className="speed-link">
          <code>{link.replace(/^https?:\/\//, '')}</code>
          <button
            className="text-button"
            onClick={() => {
              navigator.clipboard?.writeText(link).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              })
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="speed-host-actions">
        {phase === 'lobby' && (
          <button className="button" onClick={start} disabled={busy} aria-busy={busy}>
            {busy ? 'Starting…' : `Start the ${session.lengthMin} minutes`}
          </button>
        )}
        <a className="button secondary" href="#/speed/room" target="_blank" rel="noreferrer">
          Open the room screen
        </a>
        {phase !== 'lobby' && (
          <button className={`button${phase === 'over' ? '' : ' secondary'}`} onClick={() => (phase === 'over' ? end() : setConfirmEnd(true))} disabled={busy}>
            End now
          </button>
        )}
        {phase === 'lobby' && (
          <button className="text-button" onClick={() => setConfirmEnd(true)} disabled={busy}>
            Close the lobby
          </button>
        )}
      </div>
      {phase === 'grace' && <p className="hint">Time’s up. Players are finishing the round they’re in. End now closes every open round, and votes already cast are kept.</p>}

      <ConfirmSheet
        open={confirmEnd}
        title={phase === 'lobby' ? 'Close the lobby?' : 'End the session now?'}
        confirmLabel={phase === 'lobby' ? 'Close the lobby' : 'End now'}
        busy={busy}
        error={error}
        onCancel={() => setConfirmEnd(false)}
        onConfirm={end}
      >
        <p>{phase === 'lobby' ? 'Nobody has played yet. You can open a new session any time.' : 'Every open round closes. Votes already cast are kept.'}</p>
      </ConfirmSheet>
    </section>
  )
}

type SortKey = 'title' | 'reviews' | 'keep' | 'revise' | 'scrap' | 'verdict'
const VERDICT_ORDER: Record<Verdict, number> = { scrap: 0, revise: 1, keep: 2, more: 3 }

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Results({ sessions, pick, setPick }: { sessions: Session[]; pick: string | 'all'; setPick: (p: string | 'all') => void }) {
  const { games } = useGames()
  const votes = useVotes(pick)
  const results = useResults(games, votes)
  const overrides = useOverrides(true)
  const [sort, setSort] = useState<SortKey>('reviews')
  const [filter, setFilter] = useState<Verdict | 'all'>('all')
  const [open, setOpen] = useState<GameResult | null>(null)

  const verdictOf = (r: GameResult): Verdict => overrides.get(r.id) ?? r.verdict
  const rows = useMemo(() => {
    if (!results) return []
    const share = (r: GameResult, c: Choice) => (r.reviews ? r.tally[c] / r.reviews : -1)
    return results
      .filter((r) => filter === 'all' || verdictOf(r) === filter)
      .sort((a, b) => {
        if (sort === 'title') return a.title.localeCompare(b.title)
        if (sort === 'reviews') return b.reviews - a.reviews || a.title.localeCompare(b.title)
        if (sort === 'verdict') return VERDICT_ORDER[verdictOf(a)] - VERDICT_ORDER[verdictOf(b)] || a.title.localeCompare(b.title)
        return share(b, sort) - share(a, sort) || b.reviews - a.reviews
      })
  }, [results, sort, filter, overrides])

  const counts = useMemo(() => {
    const c: Record<Verdict, number> = { keep: 0, revise: 0, scrap: 0, more: 0 }
    results?.forEach((r) => c[verdictOf(r)]++)
    return c
  }, [results, overrides])

  const titles = new Map(games.map((g) => [g.id, g.title]))
  const stamp = new Date().toISOString().slice(0, 10)

  return (
    <section className="speed-results" aria-labelledby="sd-results">
      <div className="section-head">
        <h2 id="sd-results" className="section-title">Results</h2>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="sd-session">Votes from</label>
        <select id="sd-session" className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="all">Every session</option>
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.createdAt ? s.createdAt.toDate().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'New session'}
              {s.playerCount ? ` · ${s.playerCount} players` : ''}
            </option>
          ))}
        </select>
      </div>

      {!results ? (
        <p className="hint">Loading votes…</p>
      ) : votes!.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">No votes yet. Results fill in live as people play, with a verdict for each game once it has {MIN_REVIEWS} reviews.</p>
        </div>
      ) : (
        <>
          <p className="hint">
            {votes!.length} votes on {results.filter((r) => r.reviews > 0).length} of {games.length} games. Keep or Scrap needs 60% of the votes, otherwise Revise.
          </p>
          <fieldset className="choices">
            <legend className="field-label">Show</legend>
            <div className="verdict-filter">
              {(['all', 'keep', 'revise', 'scrap', 'more'] as const).map((v) => (
                <label key={v} className={`chip verdict-chip ${v}`}>
                  <input type="radio" name="sd-filter" checked={filter === v} onChange={() => setFilter(v)} />
                  <span>
                    {v === 'all' ? 'All' : VERDICT_LABELS[v]} {v === 'all' ? results.length : counts[v]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="speed-tools">
            <label className="field-label" htmlFor="sd-sort">Sort by</label>
            <select id="sd-sort" className="input" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="reviews">Most reviews</option>
              <option value="keep">Most Keep</option>
              <option value="revise">Most Revise</option>
              <option value="scrap">Most Scrap</option>
              <option value="verdict">Verdict</option>
              <option value="title">Title</option>
            </select>
          </div>

          <div className="result-table" role="table" aria-label="Results by game">
            <div className="result-row result-headrow" role="row">
              {(['title', 'reviews', 'keep', 'verdict'] as const).map((k) => (
                <span key={k} role="columnheader" aria-sort={sort === k ? (k === 'title' ? 'ascending' : 'descending') : 'none'}>
                  <button className="sort-button" onClick={() => setSort(k)}>
                    {k === 'title' ? 'Game' : k === 'reviews' ? 'Reviews' : k === 'keep' ? 'Keep, Revise, Scrap' : 'Verdict'}
                  </button>
                </span>
              ))}
              <span role="columnheader">Top reasons</span>
            </div>
            {rows.map((r) => (
              <button key={r.id} className="result-row" role="row" onClick={() => setOpen(r)}>
                <span role="cell" className="result-title">{r.title}</span>
                <span role="cell" className="result-reviews">
                  {r.reviews}
                  <span className="result-label"> reviews</span>
                </span>
                <span role="cell">
                  <VoteBar r={r} />
                </span>
                <span role="cell">
                  <VerdictPill v={verdictOf(r)} overridden={overrides.has(r.id)} />
                </span>
                <span role="cell" className="result-reasons">
                  {r.reasons.slice(0, 2).map(([k, n]) => `${REASON_LABELS[k]} ×${n}`).join(', ')}
                  {r.notes.length > 0 && <span className="result-notes">{r.notes.length} {r.notes.length === 1 ? 'note' : 'notes'}</span>}
                </span>
              </button>
            ))}
          </div>
          {rows.length === 0 && (
            <div className="empty compact">
              <p className="empty-text">No games have that verdict yet.</p>
              <button className="button secondary" onClick={() => setFilter('all')}>
                Show every game
              </button>
            </div>
          )}

          <div className="speed-host-actions">
            <button className="button secondary" onClick={() => download(`speed-dating-votes-${stamp}.csv`, votesCsv(votes!, titles))}>
              Download votes CSV
            </button>
            <button className="button secondary" onClick={() => download(`speed-dating-summary-${stamp}.csv`, summaryCsv(results, overrides))}>
              Download summary CSV
            </button>
          </div>
        </>
      )}

      {open && <GameResultSheet result={open} votes={(votes ?? []).filter((v) => v.gameId === open.id)} override={overrides.get(open.id)} onClose={() => setOpen(null)} />}
    </section>
  )
}

function VoteBar({ r }: { r: GameResult }) {
  if (!r.reviews) return <span className="result-none">No votes</span>
  return (
    <span className="vote-bar-wrap">
      <span className="vote-bar" aria-hidden="true">
        {CHOICES.map((c) => (r.tally[c] ? <span key={c} className={c} style={{ width: `${pct(r.tally[c], r.reviews)}%` }} /> : null))}
      </span>
      <span className="vote-nums">
        {CHOICES.map((c) => `${CHOICE_LABELS[c]} ${pct(r.tally[c], r.reviews)}%`).join(' · ')}
      </span>
    </span>
  )
}

function VerdictPill({ v, overridden }: { v: Verdict; overridden?: boolean }) {
  return (
    <span className={`vote-pill ${v}`}>
      {v !== 'more' && <ChoiceIcon choice={v} size={14} />}
      {VERDICT_LABELS[v]}
      {overridden && <span className="visually-hidden"> (set by a sponsor)</span>}
      {overridden && <span aria-hidden="true">*</span>}
    </span>
  )
}

function GameResultSheet({ result, votes, override, onClose }: { result: GameResult; votes: FullVote[]; override?: Choice; onClose: () => void }) {
  const { games } = useGames()
  const game = games.find((g) => g.id === result.id)
  const [busy, setBusy] = useState(false)
  const setVerdict = async (v: Choice | null) => {
    setBusy(true)
    try {
      if (v) await setDoc(doc(db, 'gameVerdicts', result.id), { verdict: v, by: auth_uid(), at: serverTimestamp() })
      else await deleteDoc(doc(db, 'gameVerdicts', result.id))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open
      title={result.title}
      onClose={onClose}
      footer={
        <button className="button secondary" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="stack">
        <VoteBar r={result} />
        <fieldset className="choices">
          <legend className="field-label">Verdict</legend>
          <p className="hint">The votes say {VERDICT_LABELS[result.verdict]}. Pick another to overrule them.</p>
          <div className="segmented cols-4">
            <label className="chip">
              <input type="radio" name="sd-verdict" checked={!override} disabled={busy} onChange={() => setVerdict(null)} />
              <span>Votes</span>
            </label>
            {CHOICES.map((c) => (
              <label key={c} className="chip">
                <input type="radio" name="sd-verdict" checked={override === c} disabled={busy} onChange={() => setVerdict(c)} />
                <span>{CHOICE_LABELS[c]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {game && (
          <div className="speed-card-preview">
            <GameFace game={game} compact />
          </div>
        )}
        <GameSourceNote id={result.id} />
        <h3 className="form-section-title">Every vote</h3>
        {votes.length === 0 ? (
          <p className="hint">No votes on this game yet.</p>
        ) : (
          <ul className="vote-list">
            {[...votes]
              .sort((a, b) => (b.castAtMs ?? 0) - (a.castAtMs ?? 0))
              .map((v) => (
                <li key={`${v.sessionId}-${v.uid}`}>
                  <span className={`vote-pill ${v.choice}`}>
                    <ChoiceIcon choice={v.choice} size={14} />
                    {CHOICE_LABELS[v.choice]}
                  </span>
                  <span className="vote-who">{v.name || 'A player'}</span>
                  {v.reasons.length > 0 && <span className="vote-reasons">{v.reasons.map((r) => REASON_LABELS[r]).join(', ')}</span>}
                  {v.note && <span className="vote-note">“{v.note}”</span>}
                </li>
              ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
