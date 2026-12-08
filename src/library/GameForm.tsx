import { useEffect, useRef, useState } from 'react'
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { useMode } from '../shell/ModeContext'
import { go } from '../shell/useRoute'
import { askKevinAboutGame, saveCrewGame, type CrewGame } from '../games/crewGames'
import {
  LIMITS,
  applySuggestion,
  emptyGame,
  gameProblems,
  reelSite,
  type CrewGameFields,
  type GameCoachReply,
  type GameSuggestion,
} from '../../shared/gameDraft'

const FIELD_LABELS: Record<string, string> = {
  title: 'Name',
  oneLiner: 'One-liner',
  howToWin: 'How you win',
  whoPlays: 'Who plays',
  howToPlay: 'How to play',
  rules: 'Rules',
}

// Add a game to the Game Bank, or edit one. Anyone in the club can add one. It saves as a
// draft, and an officer or sponsor approves it.
export function GameForm({ id, uid }: { id?: string; uid: string }) {
  const live = useLiveDoc<Omit<CrewGame, 'id'>>(id ? doc(db, 'crewGames', id) : null, [id])
  if (!id) return <Form uid={uid} />
  if (live.status === 'loading') return null
  if (live.status === 'error' || !live.data) {
    return (
      <section className="empty">
        <h2 className="empty-title">Game not found</h2>
        <p className="empty-text">It may have been deleted.</p>
        <a className="button secondary" href="#/library/games">Back to the Game Bank</a>
      </section>
    )
  }
  return <Form uid={uid} existing={live.data as CrewGame} />
}

function Form({ uid, existing }: { uid: string; existing?: CrewGame }) {
  const mode = useMode()
  const [g, setG] = useState<CrewGameFields>(() =>
    existing
      ? {
          title: existing.title,
          oneLiner: existing.oneLiner,
          howToWin: existing.howToWin,
          whoPlays: existing.whoPlays,
          howToPlay: existing.howToPlay.length >= 2 ? existing.howToPlay : [...existing.howToPlay, ''],
          rules: existing.rules.length ? existing.rules : [''],
          links: existing.links,
          notes: existing.notes,
        }
      : emptyGame(),
  )
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const problems = gameProblems(g)
  const allowed = !existing || mode.can('leadCrew') || (existing.status === 'draft' && existing.createdBy === uid)

  const set = (patch: Partial<CrewGameFields>) => setG((x) => ({ ...x, ...patch }))
  const setLine = (k: 'howToPlay' | 'rules' | 'links', i: number, v: string) => setG((x) => ({ ...x, [k]: x[k].map((s, j) => (j === i ? v : s)) }))
  const addLine = (k: 'howToPlay' | 'rules' | 'links') => setG((x) => ({ ...x, [k]: [...x[k], ''] }))
  const dropLine = (k: 'howToPlay' | 'rules' | 'links', i: number) => setG((x) => ({ ...x, [k]: x[k].filter((_, j) => j !== i) }))

  async function save() {
    setTried(true)
    if (problems.length > 0) {
      document.getElementById(`gf-${problems[0].field}`)?.focus()
      return
    }
    setSaving(true)
    setSaveError(undefined)
    try {
      const savedId = await saveCrewGame(existing?.id ?? null, g, uid)
      go(`library/games/${savedId}`)
    } catch {
      setSaveError('That didn’t save. Check your connection and try again.')
      setSaving(false)
    }
  }

  if (!allowed) {
    return (
      <section className="empty">
        <h2 className="empty-title">This game is locked</h2>
        <p className="empty-text">Once a game is approved, only officers and sponsors change it.</p>
        <a className="button secondary" href={`#/library/games/${existing!.id}`}>Back to the game</a>
      </section>
    )
  }

  const err = (field: keyof CrewGameFields) => (tried ? problems.find((p) => p.field === field)?.text : undefined)

  return (
    <div className="stack game-form">
      <h2 className="event-name">{existing ? 'Edit game' : 'Add a game'}</h2>
      {!existing && <p className="hint">Write it the way an MC would explain it. It saves as a draft, and an officer or sponsor adds it to the Game Bank.</p>}

      <Text id="title" label="Name" value={g.title} max={LIMITS.title} error={err('title')} onChange={(v) => set({ title: v })} placeholder="e.g. Cup Stack Showdown" />
      <Text id="oneLiner" label="One-liner" hint="One sentence that makes the crowd want to watch." value={g.oneLiner} max={LIMITS.oneLiner} error={err('oneLiner')} onChange={(v) => set({ oneLiner: v })} placeholder="e.g. Two grades race to build a cup pyramid." />
      <Text id="howToWin" label="How you win" hint="One line. Anyone in the bleachers can tell who won." value={g.howToWin} max={LIMITS.howToWin} error={err('howToWin')} onChange={(v) => set({ howToWin: v })} placeholder="e.g. First pyramid standing for 3 seconds wins." />
      <Text id="whoPlays" label="Who plays" value={g.whoPlays} max={LIMITS.whoPlays} error={err('whoPlays')} onChange={(v) => set({ whoPlays: v })} placeholder="e.g. One player from each grade" />

      <Lines id="howToPlay" label="How to play" hint="2 or 3 short steps, in order." items={g.howToPlay} max={LIMITS.maxSteps} min={LIMITS.minSteps} noun="step" error={err('howToPlay')} onChange={(i, v) => setLine('howToPlay', i, v)} onAdd={() => addLine('howToPlay')} onDrop={(i) => dropLine('howToPlay', i)} />
      <Lines id="rules" label="Rules" hint="1 to 3 rules that keep it fair and safe." items={g.rules} max={LIMITS.maxRules} min={LIMITS.minRules} noun="rule" error={err('rules')} onChange={(i, v) => setLine('rules', i, v)} onAdd={() => addLine('rules')} onDrop={(i) => dropLine('rules', i)} />

      <details className="more" open={g.links.length > 0 || !!g.notes}>
        <summary>Reels and notes (optional)</summary>
        <div className="stack">
          <div className="field" id="gf-links" tabIndex={-1}>
            <span className="field-label">Reel links</span>
            <p className="hint">Paste an Instagram, YouTube or TikTok link that shows the game.</p>
            {g.links.map((l, i) => (
              <div key={i} className="line-row">
                <input
                  className="input"
                  type="url"
                  inputMode="url"
                  aria-label={`Link ${i + 1}`}
                  value={l}
                  onChange={(e) => setLine('links', i, e.target.value)}
                  placeholder="https://www.tiktok.com/…"
                  aria-invalid={!!l.trim() && !reelSite(l)}
                />
                <button className="text-button" onClick={() => dropLine('links', i)} aria-label={`Remove link ${i + 1}`}>
                  Remove
                </button>
              </div>
            ))}
            {g.links.length < LIMITS.maxLinks && (
              <button className="text-button add" onClick={() => addLine('links')}>
                Add a link
              </button>
            )}
            {err('links') && <p className="field-error">{err('links')}</p>}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="gf-notes">Notes</label>
            <textarea id="gf-notes" className="input textarea" rows={4} maxLength={LIMITS.notes} value={g.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Saw this at a college game. Needs 40 cups." />
            {err('notes') && <p className="field-error">{err('notes')}</p>}
          </div>
        </div>
      </details>

      <KevinPanel game={g} gameId={existing?.id ?? null} onAccept={(s) => setG((x) => applySuggestion(x, s))} />

      {tried && problems.length > 0 && (
        <div className="problems" role="alert">
          <p>Before it saves:</p>
          <ul>
            {[...new Map(problems.map((p) => [p.field, p])).values()].map((p) => (
              <li key={p.field}>
                <a href={`#gf-${p.field}`} onClick={(e) => (e.preventDefault(), document.getElementById(`gf-${p.field}`)?.focus())}>
                  {p.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {saveError && (
        <p className="error" role="alert">
          {saveError}
        </p>
      )}
      <div className="edit-actions">
        <button className="button" onClick={save} disabled={saving} aria-busy={saving}>
          {saving ? 'Saving…' : existing?.status === 'approved' ? 'Save changes' : 'Save draft'}
        </button>
        <a className="button secondary" href={existing ? `#/library/games/${existing.id}` : '#/library/games'}>
          Cancel
        </a>
      </div>
    </div>
  )
}

function Text({ id, label, hint, value, max, error, onChange, placeholder }: { id: string; label: string; hint?: string; value: string; max: number; error?: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={`gf-${id}`}>
        {label}
      </label>
      {hint && <p className="hint">{hint}</p>}
      <input id={`gf-${id}`} className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-invalid={!!error} />
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

function Lines(p: { id: string; label: string; hint: string; items: string[]; min: number; max: number; noun: string; error?: string; onChange: (i: number, v: string) => void; onAdd: () => void; onDrop: (i: number) => void }) {
  return (
    <fieldset className="field lines">
      <legend className="field-label">{p.label}</legend>
      <p className="hint">{p.hint}</p>
      <ol className="line-list">
        {p.items.map((s, i) => (
          <li key={i} className="line-row">
            <span className="line-num" aria-hidden="true">
              {i + 1}
            </span>
            <input
              id={i === 0 ? `gf-${p.id}` : undefined}
              className="input"
              aria-label={`${p.label}, ${p.noun} ${i + 1}`}
              maxLength={LIMITS.step}
              value={s}
              onChange={(e) => p.onChange(i, e.target.value)}
              aria-invalid={!!p.error}
            />
            {p.items.length > p.min && (
              <button className="text-button" onClick={() => p.onDrop(i)} aria-label={`Remove ${p.noun} ${i + 1}`}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ol>
      {p.items.length < p.max && (
        <button className="text-button add" onClick={p.onAdd}>
          Add a {p.noun}
        </button>
      )}
      {p.error && <p className="field-error">{p.error}</p>}
    </fieldset>
  )
}

// Kevin reads the card so far and asks a question or two. His suggestions only reformat your
// own words, and nothing changes until you tap Accept.
function KevinPanel({ game, gameId, onAccept }: { game: CrewGameFields; gameId: string | null; onAccept: (s: GameSuggestion) => void }) {
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState<GameCoachReply | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<Set<number>>(new Set())
  const replyRef = useRef<HTMLDivElement>(null)
  const empty = !game.title.trim() && !game.oneLiner.trim() && !game.howToPlay.some((s) => s.trim())

  useEffect(() => {
    if (reply) replyRef.current?.focus()
  }, [reply])

  async function ask() {
    setBusy(true)
    setError(undefined)
    try {
      const { links: _l, notes: _n, ...words } = game
      const res = await askKevinAboutGame({ game: words, question: question.trim() || undefined, gameId })
      setReply(res.data)
      setDone(new Set())
      setQuestion('')
    } catch (e) {
      const msg = (e as { message?: string }).message
      setError(msg && !/internal/i.test(msg) ? msg : 'Kevin couldn’t answer right now. Try again in a minute.')
    } finally {
      setBusy(false)
    }
  }

  const close = (i: number) => setDone((d) => new Set(d).add(i))

  return (
    <section className="kevin-panel" aria-labelledby="kevin-heading">
      <h3 id="kevin-heading">Ask Kevin</h3>
      <p className="hint">Kevin the Crew Chief reads your card and asks what would make it better. He won’t write the game for you.</p>
      {reply && (
        <div className="kevin-reply" ref={replyRef} tabIndex={-1}>
          <p>{reply.message}</p>
          {reply.questions.length > 0 && (
            <ul className="kevin-questions">
              {reply.questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          )}
          {reply.suggestions.map((s, i) =>
            done.has(i) ? null : (
              <div key={i} className="kevin-suggestion">
                <p className="kevin-suggestion-field">{FIELD_LABELS[s.field] ?? s.field}</p>
                <p className="kevin-suggestion-after">{s.after}</p>
                <div className="edit-actions">
                  <button className="button secondary" onClick={() => (onAccept(s), close(i))}>
                    Accept
                  </button>
                  <button className="button secondary" onClick={() => close(i)}>
                    Reject
                  </button>
                </div>
              </div>
            ),
          )}
        </div>
      )}
      <div className="field">
        <label className="field-label" htmlFor="kevin-q">Your question (optional)</label>
        <input id="kevin-q" className="input" maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Is this safe in a packed gym?" />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button secondary" onClick={ask} disabled={busy || empty} aria-busy={busy}>
        {busy ? 'Kevin is reading…' : reply ? 'Ask Kevin again' : 'Ask Kevin'}
      </button>
      {empty && <p className="hint">Write a name or a step first.</p>}
    </section>
  )
}
