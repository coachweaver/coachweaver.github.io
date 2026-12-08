import { useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import { go } from '../shell/useRoute'
import { formatDay } from '../lib/dates'
import { usePeople } from '../events/data'
import type { Game } from '../games/gameLogic'
import { GameFace, GameSourceNote } from '../games/GameParts'
import { UpvoteButton } from '../games/UpvoteButton'
import { useUpvotes } from '../games/upvotes'
import { logGameUse, removeGameUse, useGameUses } from '../games/usage'
import { approveGame, asGame, deleteCrewGame, isCrewId, sendBackToDraft, type CrewGame } from '../games/crewGames'
import { reelSite } from '../../shared/gameDraft'
import { todayInSchool } from '../../shared/milestones'

// One Game Bank game in full: the card, upvotes, where it was played, and for games the crew
// added, their reel links and notes. To use it in a rally, pick it from a game segment.
export function GamePage({ id, uid }: { id: string; uid: string }) {
  const gameId = decodeURIComponent(id)
  const crew = isCrewId(gameId)
  const live = useLiveDoc<Record<string, unknown>>(doc(db, crew ? 'crewGames' : 'games', gameId), [gameId])
  if (live.status === 'loading') return null
  if (live.status === 'error' || !live.data) {
    return (
      <section className="empty">
        <h2 className="empty-title">Game not found</h2>
        <p className="empty-text">It may have been taken out of the Game Bank.</p>
        <a className="button secondary" href="#/library/games">Back to the Game Bank</a>
      </section>
    )
  }
  const c = crew ? ({ ...live.data, id: gameId } as unknown as CrewGame) : null
  const game = c ? asGame(c) : ({ ...live.data, id: gameId } as unknown as Game)
  return <GameView game={game} crew={c} uid={uid} />
}

function GameView({ game, crew, uid }: { game: Game; crew: CrewGame | null; uid: string }) {
  const mode = useMode()
  const people = usePeople()
  const votes = useUpvotes(uid)
  const lead = mode.can('leadCrew')
  const draft = crew?.status === 'draft'
  const canEdit = !!crew && (lead || (draft && crew.createdBy === uid))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const run = async (fn: () => Promise<unknown>, fail: string) => {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
    } catch {
      setError(fail)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="stack game-page">
      {draft && (
        <p className="draft-note" role="note">
          <strong>Draft.</strong> {lead ? 'Read it through, then approve it for the Game Bank.' : 'An officer or sponsor approves it before it joins the Game Bank.'}
        </p>
      )}
      <div className="game-page-head">
        <h2 className="event-name">{game.title}</h2>
        <UpvoteButton big count={votes.tally.get(game.id) ?? 0} on={votes.mine.has(game.id)} onToggle={() => votes.toggle(game.id)} title={game.title} />
      </div>
      {crew && (
        <p className="game-byline">
          Added by {people.name(crew.createdBy)}
          {crew.status === 'approved' && crew.approvedBy ? `, approved by ${people.name(crew.approvedBy)}` : ''}
        </p>
      )}

      <GameFace game={game} />

      {crew && crew.links.length > 0 && (
        <section className="game-section" aria-labelledby="reels">
          <h3 id="reels">Reels and videos</h3>
          <ul className="reel-list">
            {crew.links.map((l) => (
              <li key={l}>
                <a className="reel-link" href={l} target="_blank" rel="noreferrer">
                  <PlayIcon />
                  <span className="reel-text">
                    <span className="reel-site">{reelSite(l) ?? 'Link'}</span>
                    <span className="reel-url">{l.replace(/^https:\/\/(www\.)?/, '')}</span>
                  </span>
                  <span className="reel-out" aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {crew && crew.notes && (
        <section className="game-section game-notes-panel" aria-labelledby="notes">
          <h3 id="notes">Notes</h3>
          <p className="crew-notes">{crew.notes}</p>
        </section>
      )}

      <UsedAt gameId={game.id} uid={uid} lead={lead} />

      {mode.can('manageClub') && !crew && <GameSourceNote id={game.id} />}
      {mode.can('editPlan') && !draft && (
        <p className="hint">To use it, open a game segment in a plan and tap Pick from the Game Bank. It fills in the title, the steps, how to win and who plays.</p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {crew && (canEdit || lead) && (
        <div className="game-actions">
          <div className="game-actions-main">
            {lead && draft && (
              <button className="button" disabled={busy} onClick={() => run(() => approveGame(crew.id, uid), 'That didn’t approve. Check your connection and try again.')}>
                Approve for the Game Bank
              </button>
            )}
            {canEdit && (
              <a className="button secondary" href={`#/library/games/${crew.id}/edit`}>
                Edit game
              </a>
            )}
            {lead && !draft && (
              <button className="text-button" disabled={busy} onClick={() => run(() => sendBackToDraft(crew.id), 'That didn’t save. Try again.')}>
                Move back to drafts
              </button>
            )}
          </div>
          <DeleteGame
            busy={busy}
            show={lead || (draft && crew.createdBy === uid)}
            onDelete={() => run(async () => {
              await deleteCrewGame(crew.id)
              go('library/games')
            }, 'That didn’t delete. Try again.')}
          />
        </div>
      )}
    </article>
  )
}

function PlayIcon() {
  return (
    <svg className="reel-play" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <circle cx="14" cy="14" r="14" fill="currentColor" />
      <path d="M11.5 9.5v9l7-4.5z" fill="var(--surface)" />
    </svg>
  )
}

function DeleteGame({ show, busy, onDelete }: { show: boolean; busy: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!show) return null
  if (!asking) {
    return (
      <button className="text-button danger" onClick={() => setAsking(true)}>
        Delete game
      </button>
    )
  }
  return (
    <div className="confirm-inline" role="group" aria-label="Delete this game?">
      <p>Delete this game for everyone? Upvotes on it stop counting.</p>
      <div className="edit-actions">
        <button className="button secondary" onClick={() => setAsking(false)} autoFocus>
          Keep it
        </button>
        <button className="button danger" disabled={busy} onClick={onDelete}>
          Delete game
        </button>
      </div>
    </div>
  )
}

// Where the game was played: past events are counted by the app, and officers log older rallies.
function UsedAt({ gameId, uid, lead }: { gameId: string; uid: string; lead: boolean }) {
  const { uses } = useGameUses()
  const list = uses.get(gameId) ?? []
  const [adding, setAdding] = useState(false)
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()
  const today = todayInSchool()

  const save = async () => {
    setError(undefined)
    if (!date || date > today) return setError('Pick the date it was played. It has to be today or earlier.')
    if (!note.trim()) return setError('Name the event, like Winter sports pep rally.')
    try {
      await logGameUse(gameId, date, note.slice(0, 120), uid)
      setAdding(false)
      setDate('')
      setNote('')
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    }
  }

  return (
    <section className="game-section used-at" aria-labelledby="used-heading">
      <h3 id="used-heading">{list.length === 0 ? 'Not played yet' : `Played ${list.length === 1 ? 'once' : `${list.length} times`}`}</h3>
      {list.length === 0 && <p className="hint">Once it runs at a pep rally or game, it shows here on its own.</p>}
      {list.length > 0 && (
        <ul className="used-list">
          {list.map((u) => (
            <li key={u.from + u.id}>
              <span className="used-date">{formatDay(u.date)}</span>
              {u.eventId ? <a href={`#/events/${u.eventId}`}>{u.label}</a> : <span>{u.label}</span>}
              {lead && u.from === 'log' && (
                <button className="text-button" onClick={() => removeGameUse(u.id)} aria-label={`Remove ${u.label} on ${formatDay(u.date)}`}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {lead && !adding && (
        <button className="text-button add" onClick={() => setAdding(true)}>
          Log a past rally
        </button>
      )}
      {lead && adding && (
        <div className="used-form">
          <div className="field">
            <label className="field-label" htmlFor="used-date">Date played</label>
            <input id="used-date" className="input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="used-note">Event</label>
            <input id="used-note" className="input" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Winter sports pep rally" />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="edit-actions">
            <button className="button" onClick={save}>
              Log it
            </button>
            <button className="button secondary" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
