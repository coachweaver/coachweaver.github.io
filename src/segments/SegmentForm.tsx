import { useEffect } from 'react'
import { OwnerPicker } from '../components/OwnerPicker'
import { TypeIcon } from './TypeIcon'
import { TYPE_LABELS } from './segmentWrites'
import type { Person } from '../events/data'
import { MAX_SUPPLIES, PHASES, type CrowdRole, type Segment } from '../../shared/types'

type Props = {
  fid: (field: string) => string // the input id for a field, used by jump links
  draft: Segment
  set: (patch: Partial<Segment>) => void
  people: Person[]
  infoCapMin: number
  isHomeGame: boolean
  focusField?: string
  pickGame?: () => void
}

function Text({ id, label, value, onChange, placeholder, hint, type = 'text' }: { id: string; label: string; value?: string; onChange: (v: string) => void; placeholder?: string; hint?: string; type?: string }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" />
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

// A link field with its "none" choice. Ticking none clears the link, so the plan says
// "we decided nothing is needed" instead of leaving it blank.
function LinkOrNone({ id, label, link, none, noneLabel, onLink, onNone }: { id: string; label: string; link?: string; none?: boolean; noneLabel: string; onLink: (v: string) => void; onNone: (v: boolean) => void }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {!none && <input id={id} className="input" type="url" inputMode="url" value={link ?? ''} onChange={(e) => onLink(e.target.value)} placeholder="https://" autoComplete="off" />}
      <label className="check">
        <input id={none ? id : undefined} type="checkbox" checked={!!none} onChange={(e) => onNone(e.target.checked)} />
        <span>{noneLabel}</span>
      </label>
    </div>
  )
}

function Chips<T extends string | number>({ id, label, options, value, onChange, labels }: { id: string; label: string; options: T[]; value?: T; onChange: (v: T) => void; labels?: Record<string, string> }) {
  return (
    <fieldset className="choices" id={id} tabIndex={-1}>
      <legend>{label}</legend>
      <div className="chips" style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 5)}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label key={String(o)} className="chip">
            <input type="radio" name={id} checked={value === o} onChange={() => onChange(o)} />
            <span>{labels?.[String(o)] ?? String(o)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SegmentForm({ fid, draft: d, set, people, infoCapMin, isHomeGame, focusField, pickGame }: Props) {
  // A jump link from the Mark ready sheet lands on its field.
  useEffect(() => {
    if (!focusField) return
    const el = document.getElementById(fid(focusField))
    if (el) {
      el.scrollIntoView({ block: 'center' })
      ;(el.querySelector('input') ?? el).focus({ preventScroll: true })
    }
  }, [focusField, fid])

  const steps = d.howToPlay && d.howToPlay.length > 0 ? d.howToPlay : ['']
  const supplies = d.supplies ?? []

  return (
    <div className="seg-form">
      {d.type === 'game' && pickGame && (
        <button className="button secondary bank-pick" onClick={pickGame}>
          Pick from the Game Bank
        </button>
      )}
      <section className="form-section basics">
      <h3 className="form-section-title">The basics</h3>
      <Text id={fid('title')} label="Title" value={d.title} onChange={(title) => set({ title })} />
      <OwnerPicker id={fid('ownerUid')} label="Owner" value={d.ownerUid} onChange={(ownerUid) => set({ ownerUid })} people={people} />

      {isHomeGame && <Chips id={fid('phase')} label="Part of the game" options={PHASES} value={d.phase} onChange={(phase) => set({ phase })} />}

      <div className="field">
        <label className="field-label" htmlFor={fid('minutes')}>
          Minutes
        </label>
        <div className="num-row">
          <input
            id={fid('minutes')}
            className="input num"
            inputMode="numeric"
            pattern="[0-9]*"
            value={d.minutes ?? ''}
            onChange={(e) => set({ minutes: /^\d+$/.test(e.target.value) ? Number(e.target.value) : undefined })}
          />
          <span className="suffix">min</span>
        </div>
        {d.type === 'info' && <p className="hint">Info segments run {infoCapMin} minutes at most.</p>}
      </div>

      </section>

      <section className="form-section crowd">
      <h3 className="form-section-title">The crowd</h3>
      <Chips id={fid('energy')} label="Energy (1 calm, 5 loudest)" options={[1, 2, 3, 4, 5]} value={d.energy} onChange={(energy) => set({ energy })} />
      <Chips<CrowdRole>
        id={fid('crowdRole')}
        label="Crowd role"
        options={['watch', 'cheer', 'play']}
        value={d.crowdRole}
        onChange={(crowdRole) => set({ crowdRole })}
        labels={{ watch: 'Watch', cheer: 'Cheer', play: 'Play' }}
      />
      <Text id={fid('crowdAction')} label="What the crowd does" value={d.crowdAction} onChange={(crowdAction) => set({ crowdAction })} placeholder="e.g. Chant the team name on three" />
      </section>

      <section className="form-section type-panel">
      <h3 className="form-section-title"><span className="type-badge"><TypeIcon type={d.type} size={16} /></span>{TYPE_LABELS[d.type]} details</h3>
      {d.type === 'game' && (
        <>
          <fieldset className="choices" id={fid('howToPlay')} tabIndex={-1}>
            <legend>How to play (3 steps or fewer)</legend>
            {steps.map((step, i) => (
              <div key={i} className="goal-row">
                <label className="visually-hidden" htmlFor={`${fid('howToPlay')}-${i}`}>
                  Step {i + 1}
                </label>
                <input
                  id={`${fid('howToPlay')}-${i}`}
                  className="input"
                  value={step}
                  placeholder={`Step ${i + 1}`}
                  onChange={(e) => set({ howToPlay: steps.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                {steps.length > 1 && (
                  <button className="text-button" onClick={() => set({ howToPlay: steps.filter((_, j) => j !== i) })}>
                    Remove
                  </button>
                )}
              </div>
            ))}
            {steps.length < 3 && (
              <button className="text-button add" onClick={() => set({ howToPlay: [...steps, ''] })}>
                Add a step
              </button>
            )}
          </fieldset>
          <Text id={fid('winCondition')} label="Win condition" value={d.winCondition} onChange={(winCondition) => set({ winCondition })} placeholder="One sentence" />
          <Text id={fid('players')} label="Players" value={d.players} onChange={(players) => set({ players })} placeholder="How many, and how they’re picked" />

          <fieldset className="choices" id={fid('supplies')} tabIndex={-1}>
            <legend>Supplies</legend>
            {!d.suppliesNone &&
              supplies.map((s, i) => (
                <div key={i} className="supply-row">
                  <input
                    className="input"
                    aria-label={`Supply ${i + 1}`}
                    placeholder="Item"
                    value={s.item}
                    onChange={(e) => set({ supplies: supplies.map((x, j) => (j === i ? { ...x, item: e.target.value } : x)) })}
                  />
                  <input
                    className="input num"
                    aria-label={`How many of supply ${i + 1}`}
                    inputMode="numeric"
                    value={s.qty}
                    onChange={(e) => set({ supplies: supplies.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value.replace(/\D/g, '')) || 0 } : x)) })}
                  />
                  <OwnerPicker
                    id={`${fid('supplies')}-who-${i}`}
                    label={`Who brings supply ${i + 1}`}
                    hideLabel
                    value={s.bringerUid}
                    onChange={(bringerUid) => set({ supplies: supplies.map((x, j) => (j === i ? { ...x, bringerUid } : x)) })}
                    people={people}
                  />
                  <button className="text-button" onClick={() => set({ supplies: supplies.filter((_, j) => j !== i) })}>
                    Remove
                  </button>
                </div>
              ))}
            {!d.suppliesNone && supplies.length < MAX_SUPPLIES && (
              <button className="text-button add" onClick={() => set({ supplies: [...supplies, { item: '', qty: 1, bringerUid: '' }] })}>
                Add a supply
              </button>
            )}
            <label className="check">
              <input type="checkbox" checked={!!d.suppliesNone} onChange={(e) => set({ suppliesNone: e.target.checked, ...(e.target.checked ? { supplies: [] } : {}) })} />
              <span>None needed</span>
            </label>
          </fieldset>

          <LinkOrNone
            id={fid('songLink')}
            label="Song"
            link={d.songLink}
            none={d.songNone}
            noneLabel="No music"
            onLink={(songLink) => set({ songLink })}
            onNone={(songNone) => set({ songNone, ...(songNone ? { songLink: '' } : {}) })}
          />
          <OwnerPicker id={fid('setupResetOwnerUid')} label="Who handles setup and reset" value={d.setupResetOwnerUid} onChange={(setupResetOwnerUid) => set({ setupResetOwnerUid })} people={people} />
        </>
      )}

      {d.type === 'hype' && (
        <>
          <Text id={fid('performers')} label="Who performs" value={d.performers} onChange={(performers) => set({ performers })} />
          <LinkOrNone
            id={fid('mediaLink')}
            label="Song or media"
            link={d.mediaLink}
            none={d.mediaNone}
            noneLabel="None"
            onLink={(mediaLink) => set({ mediaLink })}
            onNone={(mediaNone) => set({ mediaNone, ...(mediaNone ? { mediaLink: '' } : {}) })}
          />
          <Text id={fid('startCue')} label="The cue that starts it" value={d.startCue} onChange={(startCue) => set({ startCue })} placeholder="Lights drop, MC says…" />
        </>
      )}

      {d.type === 'recognition' && (
        <>
          <Text id={fid('honorees')} label="Who is recognized" value={d.honorees} onChange={(honorees) => set({ honorees })} />
          <Text
            id={fid('nameListLink')}
            label="Name list link"
            type="url"
            value={d.nameListLink}
            onChange={(nameListLink) => set({ nameListLink })}
            placeholder="https://docs.google.com/…"
            hint="A Google Drive or Docs link. Names stay in the doc, not in this app."
          />
          <OwnerPicker id={fid('presenterUid')} label="Who presents" value={d.presenterUid} onChange={(presenterUid) => set({ presenterUid })} people={people} />
          <LinkOrNone
            id={fid('walkupLink')}
            label="Walk-up music"
            link={d.walkupLink}
            none={d.walkupNone}
            noneLabel="No music"
            onLink={(walkupLink) => set({ walkupLink })}
            onNone={(walkupNone) => set({ walkupNone, ...(walkupNone ? { walkupLink: '' } : {}) })}
          />
        </>
      )}

      {d.type === 'info' && (
        <>
          <Text id={fid('speaker')} label="Speaker" value={d.speaker} onChange={(speaker) => set({ speaker })} />
          <Text id={fid('keyMessage')} label="Key message" value={d.keyMessage} onChange={(keyMessage) => set({ keyMessage })} placeholder="One sentence" />
        </>
      )}

      </section>

      <section className="form-section handoff">
      <h3 className="form-section-title">Hand-off</h3>
      <Text id={fid('transitionOut')} label="Transition out" value={d.transitionOut} onChange={(transitionOut) => set({ transitionOut })} placeholder="e.g. MC thanks the players and calls the dance team" />
      </section>
    </div>
  )
}
