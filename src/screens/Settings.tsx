import { useState } from 'react'
import type { User } from 'firebase/auth'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { formatDay } from '../lib/dates'
import { ROLE_LABELS } from '../lib/permissions'
import {
  MILESTONE_KEYS,
  MILESTONE_LABELS,
  PHASES,
  type AppSettings,
  type LogisticsBlock,
  type MilestoneKey,
  type Phase,
  type VenueAddress,
} from '../lib/settingsDefaults'
import {
  checkClub,
  checkEnergyRules,
  checkMilestoneOffsets,
  checkPepRallyClock,
  checkPhaseBoxes,
  checkPrinciples,
  checkReadiness,
  checkVenueAddresses,
  showMinutes,
} from '../lib/settingsValidation'
import { KNOWN_ADDRESSES } from '../sports/maps'
import { NumberField, TextField } from '../settings/fields'
import { SettingsSection } from '../settings/SettingsSection'
import { useSettings } from '../settings/useSettings'
import { useMode } from '../shell/ModeContext'
import { useLiveDoc } from '../lib/useFirestore'
import { DEFAULT_SIGNATURE } from '../../shared/meetingMail'
import { LookPicker } from '../shell/LookPicker'
import { Avatar } from '../people/Avatar'
import { loadOriginal, removePhoto } from '../people/photos'
import { PhotoCropper, type PhotoSource } from '../people/PhotoCropper'
import { teamsOf, type Team } from '../../shared/types'
import { MyTeam } from '../people/MyTeam'

const settingsRef = () => doc(db, 'settings/app')
const save = (fields: Record<string, unknown>) => updateDoc(settingsRef(), fields)

// Field names as people say them, for the read-only required fields list.
const FIELD_NAMES: Record<string, string> = {
  title: 'Title',
  ownerUid: 'Owner',
  minutes: 'Minutes',
  energy: 'Energy',
  crowdRole: 'Crowd role',
  crowdAction: 'Crowd action',
  transitionOut: 'Transition out',
  howToPlay: 'How to play',
  winCondition: 'Win condition',
  players: 'Players',
  supplies: 'Supplies (or none)',
  songLink: 'Song (or none)',
  setupResetOwnerUid: 'Setup and reset owner',
  performers: 'Performers',
  mediaLink: 'Media (or none)',
  startCue: 'Start cue',
  honorees: 'Honorees',
  nameListLink: 'Name list link',
  presenterUid: 'Presenter',
  walkupLink: 'Walk-up song (or none)',
  speaker: 'Speaker',
  keyMessage: 'Key message',
}
const TYPE_NAMES = { universal: 'Every segment', game: 'Game', hype: 'Hype', recognition: 'Recognition', info: 'Info' }

function daysText(key: MilestoneKey, offset: number) {
  const n = Math.abs(offset)
  return `${n} ${n === 1 ? 'day' : 'days'} ${key === 'debriefClose' ? 'after' : 'before'}`
}

// ---------- Sections ----------

function PepRallyClock({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  const rally = s.eventTypes.pepRally
  type Draft = { totalMin: number; blocks: LogisticsBlock[] }
  return (
    <SettingsSection<Draft>
      title="Pep rally clock"
      summary={(v) => `${showMinutes(v.totalMin, v.blocks)} show minutes in ${v.totalMin}`}
      value={{ totalMin: rally.totalMin, blocks: rally.logisticsBlocks }}
      canEdit={canEdit}
      check={(d) => checkPepRallyClock(d.totalMin, d.blocks)}
      onSave={(d) =>
        save({
          'eventTypes.pepRally.totalMin': d.totalMin,
          'eventTypes.pepRally.logisticsBlocks': d.blocks.map((b) => ({ name: b.name.trim(), min: b.min })),
          'eventTypes.pepRally.showMin': showMinutes(d.totalMin, d.blocks),
        })
      }
      view={(v) => (
        <>
          <p className="big-fact">
            <span className="big-num">{showMinutes(v.totalMin, v.blocks)}</span> show minutes in a {v.totalMin}-minute
            rally
          </p>
          <ul className="rows">
            {v.blocks.map((b) => (
              <li key={b.name}>
                <span>{b.name}</span>
                <span className="row-value">{b.min} min</span>
              </li>
            ))}
          </ul>
          <p className="hint">Logistics minutes are locked. Officers plan only the show minutes.</p>
        </>
      )}
      edit={(d, set) => {
        const show = [d.totalMin, ...d.blocks.map((b) => b.min)].every(Number.isInteger)
          ? showMinutes(d.totalMin, d.blocks)
          : null
        return (
          <>
            <NumberField label="Total rally length" suffix="min" value={d.totalMin} onChange={(n) => set({ ...d, totalMin: n })} />
            <fieldset className="choices">
              <legend>Logistics blocks</legend>
              {d.blocks.map((b, i) => (
                <div key={i} className="block-row">
                  <TextField
                    label={`Block ${i + 1} name`}
                    hideLabel
                    value={b.name}
                    onChange={(name) => set({ ...d, blocks: d.blocks.map((x, j) => (j === i ? { ...x, name } : x)) })}
                  />
                  <NumberField
                    label={`Block ${i + 1} minutes`}
                    hideLabel
                    suffix="min"
                    value={b.min}
                    onChange={(min) => set({ ...d, blocks: d.blocks.map((x, j) => (j === i ? { ...x, min } : x)) })}
                  />
                  <button
                    className="text-button"
                    onClick={() => set({ ...d, blocks: d.blocks.filter((_, j) => j !== i) })}
                    aria-label={`Remove ${b.name || `block ${i + 1}`}`}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button className="text-button add" onClick={() => set({ ...d, blocks: [...d.blocks, { name: '', min: 1 }] })}>
                Add a block
              </button>
            </fieldset>
            <p className="hint">{show === null ? 'Show minutes appear once every number is filled in.' : `That leaves ${show} show minutes.`}</p>
          </>
        )
      }}
    />
  )
}

function Countdown({ s, canEdit, kind }: { s: AppSettings; canEdit: boolean; kind: 'pepRally' | 'homeGame' }) {
  const offsets = s.eventTypes[kind].milestoneOffsets
  return (
    <SettingsSection<Record<MilestoneKey, number>>
      title={kind === 'pepRally' ? 'Pep rally countdown' : 'Home game countdown'}
      summary={(v) => `Kickoff ${Math.abs(v.kickoff)} days before`}
      value={offsets}
      canEdit={canEdit}
      check={checkMilestoneOffsets}
      onSave={(d) => save({ [`eventTypes.${kind}.milestoneOffsets`]: d })}
      view={(v) => (
        <ul className="rows">
          {MILESTONE_KEYS.map((k) => (
            <li key={k}>
              <span>{MILESTONE_LABELS[k]}</span>
              <span className="row-value">{daysText(k, v[k])}</span>
            </li>
          ))}
        </ul>
      )}
      edit={(d, set) => (
        <div className="num-grid">
          {MILESTONE_KEYS.map((k) => (
            <NumberField
              key={k}
              label={MILESTONE_LABELS[k]}
              suffix={k === 'debriefClose' ? 'days after' : 'days before'}
              value={Math.abs(d[k])}
              onChange={(n) => set({ ...d, [k]: k === 'debriefClose' ? n : -n })}
            />
          ))}
        </div>
      )}
    />
  )
}

function PhaseBoxes({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  type Row = { name: string; boxes: Record<Phase, number> }
  const toRows = (r: AppSettings['eventTypes']['homeGame']['phaseDefaultsBySport']): Row[] =>
    Object.keys(r)
      .sort()
      .map((name) => ({ name, boxes: r[name] }))
  const toRecord = (rows: Row[]) => Object.fromEntries(rows.map((r) => [r.name.trim(), r.boxes]))
  const checkRows = (rows: Row[]) => {
    const problems = rows.some((r) => !r.name.trim()) ? ['Each sport needs a name.'] : []
    const dupes = new Set(rows.map((r) => r.name.trim().toLowerCase())).size !== rows.length
    return [
      ...problems,
      ...(dupes ? ['A sport is listed twice.'] : []),
      ...checkPhaseBoxes(toRecord(rows.filter((r) => r.name.trim()))).filter((p) => !p.endsWith('listed twice.')),
    ]
  }
  return (
    <SettingsSection<Row[]>
      title="Home game time boxes"
      summary={(rows) => `${rows.length} ${rows.length === 1 ? 'sport' : 'sports'}`}
      value={toRows(s.eventTypes.homeGame.phaseDefaultsBySport)}
      canEdit={canEdit}
      check={checkRows}
      onSave={(rows) => save({ 'eventTypes.homeGame.phaseDefaultsBySport': toRecord(rows) })}
      view={(rows) => (
        <>
          <p className="hint">Starting minutes for each part of a home game. Officers can change them per event.</p>
          <ul className="sports">
            {rows.map((r) => (
              <li key={r.name}>
                <span className="sport-name">{r.name}</span>
                <span className="sport-boxes">{PHASES.map((p) => `${p} ${r.boxes[p]}`).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      edit={(rows, set) => (
        <>
          {rows.map((r, i) => (
            <fieldset key={i} className="choices sport-edit">
              <legend className="visually-hidden">{r.name || `Sport ${i + 1}`}</legend>
              <TextField
                label="Sport"
                value={r.name}
                onChange={(name) => set(rows.map((x, j) => (j === i ? { ...x, name } : x)))}
              />
              <div className="num-grid">
                {PHASES.map((p) => (
                  <NumberField
                    key={p}
                    label={p}
                    suffix="min"
                    value={r.boxes[p]}
                    onChange={(n) => set(rows.map((x, j) => (j === i ? { ...x, boxes: { ...x.boxes, [p]: n } } : x)))}
                  />
                ))}
              </div>
              <button className="text-button" onClick={() => set(rows.filter((_, j) => j !== i))}>
                Remove {r.name || 'this sport'}
              </button>
            </fieldset>
          ))}
          <button
            className="text-button add"
            onClick={() => set([...rows, { name: '', boxes: { Pregame: 10, Breaks: 4, Halftime: 10, Postgame: 5 } }])}
          >
            Add a sport
          </button>
        </>
      )}
    />
  )
}

function ReadinessGate({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  return (
    <SettingsSection<number>
      title="Readiness gate"
      summary={(n) => `Info segments up to ${n} min`}
      value={s.infoCapMin}
      canEdit={canEdit}
      check={checkReadiness}
      onSave={(n) => save({ infoCapMin: n })}
      view={(n) => (
        <>
          <ul className="rows">
            <li>
              <span>Longest info segment</span>
              <span className="row-value">{n} min</span>
            </li>
          </ul>
          <details className="more">
            <summary>Required fields for Ready</summary>
            <p className="hint">These are built into the gate, so the app and the database always agree.</p>
            <dl className="facts">
              {(Object.keys(TYPE_NAMES) as (keyof typeof TYPE_NAMES)[]).map((t) => (
                <div key={t}>
                  <dt>{TYPE_NAMES[t]}</dt>
                  <dd>{s.requiredFields[t].map((f) => FIELD_NAMES[f] ?? f).join(', ')}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
      edit={(n, set) => <NumberField label="Longest info segment" suffix="min" value={n} onChange={set} />}
    />
  )
}

function EnergyWarnings({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  return (
    <SettingsSection<AppSettings['energyRules']>
      title="Energy warnings"
      summary={(r) => `Open at ${r.openMin} or more, close at ${r.closeMin} or more`}
      value={s.energyRules}
      canEdit={canEdit}
      check={checkEnergyRules}
      onSave={(r) => save({ energyRules: r })}
      view={(r) => (
        <ul className="plain-list">
          <li>The first segment’s energy is below {r.openMin}.</li>
          <li>The last segment’s energy is below {r.closeMin}.</li>
          <li>Two segments in a row are at {r.lowThreshold} or lower.</li>
          <li>Two info segments are in a row.</li>
        </ul>
      )}
      edit={(r, set) => (
        <div className="num-grid">
          <NumberField label="Open at least" suffix="of 5" value={r.openMin} onChange={(n) => set({ ...r, openMin: n })} />
          <NumberField label="Close at least" suffix="of 5" value={r.closeMin} onChange={(n) => set({ ...r, closeMin: n })} />
          <NumberField
            label="Low energy is"
            suffix="or lower"
            value={r.lowThreshold}
            onChange={(n) => set({ ...r, lowThreshold: n })}
          />
        </div>
      )}
    />
  )
}

function GymAddresses({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  return (
    <SettingsSection<VenueAddress[]>
      title="Gym addresses"
      summary={(list) => `${list.length} saved, ${Object.keys(KNOWN_ADDRESSES).length} built in`}
      value={s.venueAddresses ?? []}
      canEdit={canEdit}
      check={checkVenueAddresses}
      onSave={(list) => save({ venueAddresses: list.map((v) => ({ venue: v.venue.trim(), address: v.address.trim() })) })}
      view={(list) => (
        <>
          <p className="hint">Open Maps on away games goes to these. Addresses saved here replace the built-in ones. A gym with no address opens a search for its name.</p>
          {list.length > 0 && (
            <dl className="facts">
              {list.map((v) => (
                <div key={v.venue}>
                  <dt>{v.venue}</dt>
                  <dd>{v.address}</dd>
                </div>
              ))}
            </dl>
          )}
          <details className="more">
            <summary>Built in ({Object.keys(KNOWN_ADDRESSES).length} gyms)</summary>
            <dl className="facts">
              {Object.entries(KNOWN_ADDRESSES).map(([venue, address]) => (
                <div key={venue}>
                  <dt>{venue}</dt>
                  <dd>{address}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
      edit={(list, set) => (
        <>
          <p className="hint">Use the gym name exactly as the schedule shows it, like Landrum or Woodruff.</p>
          {list.map((v, i) => (
            <div key={i} className="venue-edit">
              <TextField label={`Gym ${i + 1} name`} value={v.venue} onChange={(t) => set(list.map((x, j) => (j === i ? { ...x, venue: t } : x)))} />
              <TextField label={`Gym ${i + 1} address`} value={v.address} onChange={(t) => set(list.map((x, j) => (j === i ? { ...x, address: t } : x)))} />
              <button className="text-button" onClick={() => set(list.filter((_, j) => j !== i))}>
                Remove gym {i + 1}
              </button>
            </div>
          ))}
          <button className="text-button add" onClick={() => set([...list, { venue: '', address: '' }])}>
            Add a gym
          </button>
        </>
      )}
    />
  )
}

function Principles({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  return (
    <SettingsSection<string[]>
      title="Crew principles"
      summary={(list) => `${list.length} principles Kevin coaches from`}
      value={s.coachingPrinciples}
      canEdit={canEdit}
      check={checkPrinciples}
      onSave={(list) => save({ coachingPrinciples: list.map((p) => p.trim()) })}
      view={(list) => (
        <>
          <p className="hint">Kevin the Crew Chief (AI) ties his advice back to one of these.</p>
          <ol className="principles">
            {list.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </>
      )}
      edit={(list, set) => (
        <>
          {list.map((p, i) => (
            <div key={i} className="principle-edit">
              <label className="field-label" htmlFor={`principle-${i}`}>
                Principle {i + 1}
              </label>
              <textarea
                id={`principle-${i}`}
                className="input textarea"
                rows={2}
                value={p}
                onChange={(e) => set(list.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <button className="text-button" onClick={() => set(list.filter((_, j) => j !== i))}>
                Remove principle {i + 1}
              </button>
            </div>
          ))}
          <button className="text-button add" onClick={() => set([...list, ''])}>
            Add a principle
          </button>
        </>
      )}
    />
  )
}

function Club({ s, canEdit }: { s: AppSettings; canEdit: boolean }) {
  type Draft = { schoolYearEnd: string; coachDailyCap: number }
  return (
    <SettingsSection<Draft>
      title="School year and Kevin"
      summary={(d) => `Officer roles end ${formatDay(d.schoolYearEnd)}`}
      value={{ schoolYearEnd: s.schoolYearEnd, coachDailyCap: s.coachDailyCap }}
      canEdit={canEdit}
      check={(d) => checkClub(d.schoolYearEnd, d.coachDailyCap)}
      onSave={(d) => save(d)}
      view={(d) => (
        <ul className="rows">
          <li>
            <span>Officer roles end</span>
            <span className="row-value">{formatDay(d.schoolYearEnd)}</span>
          </li>
          <li>
            <span>Asks for Kevin per day</span>
            <span className="row-value">{d.coachDailyCap}</span>
          </li>
        </ul>
      )}
      edit={(d, set) => (
        <>
          <div className="field">
            <label className="field-label" htmlFor="year-end">
              Last day of the school year
            </label>
            <input
              id="year-end"
              className="input"
              type="date"
              value={d.schoolYearEnd}
              onChange={(e) => set({ ...d, schoolYearEnd: e.target.value })}
            />
            <p className="hint">Officer roles end after this day. Changing it doesn’t move current officers. Make them officers again to carry them over.</p>
          </div>
          <NumberField
            label="Asks for Kevin per day"
            value={d.coachDailyCap}
            onChange={(n) => set({ ...d, coachDailyCap: n })}
          />
        </>
      )}
    />
  )
}

// Sponsor-only: where replies to "Email the crew" and the 7 a.m. reminders go, and how notes
// are signed. Lives in settings/private, because everyone at school can read settings/app.
function ClubEmails({ schoolDomain }: { schoolDomain: string }) {
  type Draft = { replyTo: string; noteSignature: string }
  const live = useLiveDoc<Partial<Draft>>(doc(db, 'settings/private'), [])
  if (live.status !== 'ready') return null
  const value = { replyTo: live.data?.replyTo ?? '', noteSignature: live.data?.noteSignature ?? '' }
  return (
    <SettingsSection<Draft>
      title="Club emails"
      summary={(d) => (d.replyTo ? `Replies go to ${d.replyTo}` : 'Replies go to the club account')}
      value={value}
      canEdit
      check={(d) => {
        const problems: string[] = []
        const r = d.replyTo.trim().toLowerCase()
        if (r && (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(r) || r.split('@')[1] !== schoolDomain.toLowerCase())) problems.push(`Use one school email address, ending in @${schoolDomain}.`)
        if (d.noteSignature.trim().length > 60) problems.push('Keep the signature under 60 characters.')
        return problems
      }}
      onSave={(d) => setDoc(doc(db, 'settings/private'), { replyTo: d.replyTo.trim().toLowerCase(), noteSignature: d.noteSignature.trim() })}
      view={(d) => (
        <ul className="rows">
          <li>
            <span>Replies go to</span>
            <span className="row-value">{d.replyTo || 'The club account'}</span>
          </li>
          <li>
            <span>Notes are signed</span>
            <span className="row-value">{d.noteSignature || DEFAULT_SIGNATURE}</span>
          </li>
        </ul>
      )}
      edit={(d, set) => (
        <>
          <TextField label="Replies go to" value={d.replyTo} onChange={(v) => set({ ...d, replyTo: v })} />
          <TextField label="Sign notes as" value={d.noteSignature} onChange={(v) => set({ ...d, noteSignature: v })} />
          <p className="hint">Only sponsors see this. Members never see the reply address until they reply.</p>
        </>
      )}
    />
  )
}

// ---------- Screen ----------

const GRADES = [9, 10, 11, 12] as const

type MyRecord = { displayName?: string; teams?: Team[]; team?: Team | null; title?: string | null; grade?: number | null }

// Your photo, name, teams and grade. Photos show in Who's Who and beside your name in plans.
function Profile({ user }: { user: User }) {
  const mode = useMode()
  const club = mode.role !== 'viewer'
  const me = useLiveDoc<MyRecord>(doc(db, 'users', user.uid), [user.uid])
  const photo = useLiveDoc<{ data: string }>(doc(db, 'photos', user.uid), [user.uid])
  const [error, setError] = useState<string>()
  const rec = me.status === 'ready' ? me.data : null
  const teams = teamsOf(rec)
  const name = rec?.displayName || user.displayName || user.email || 'You'
  const hasPhoto = photo.status === 'ready' && !!photo.data

  // A picked photo, or Edit photo, opens the cropper. It saves from there.
  const [picked, setPicked] = useState<PhotoSource | null>(null)
  const [opening, setOpening] = useState(false)
  const busy = !!picked || opening

  async function editPhoto() {
    if (!hasPhoto) return
    setOpening(true)
    try {
      setPicked(await loadOriginal(user.uid, photo.data!.data))
    } finally {
      setOpening(false)
    }
  }

  async function setGrade(g: number | null) {
    setError(undefined)
    try {
      await updateDoc(doc(db, 'users', user.uid), { grade: g })
    } catch {
      setError('Your grade didn’t save. Check your connection and try again.')
    }
  }

  return (
    <section className="card profile" aria-labelledby="you-heading">
      <div className="profile-head">
        <Avatar name={name} photo={hasPhoto ? photo.data!.data : undefined} team={teams[0]} size={72} />
        <div className="profile-who">
          <h2 id="you-heading" className="profile-name">
            {name}
          </h2>
          <p className="profile-role">{[rec?.title || ROLE_LABELS[mode.role], ...teams].join(' · ')}</p>
        </div>
      </div>
      {club && (
        <div className="profile-photo">
          <label className={`button secondary file-button${busy ? ' is-busy' : ''}`} aria-busy={busy}>
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0]
                setPicked(f ? { file: f } : null)
                e.target.value = ''
              }}
            />
            {hasPhoto ? 'Change photo' : 'Add a photo'}
          </label>
          {hasPhoto && (
            <button className="button secondary" onClick={editPhoto} disabled={busy} aria-busy={opening}>
              {opening ? 'Opening…' : 'Edit photo'}
            </button>
          )}
          {hasPhoto && !busy && (
            <button className="text-button" onClick={() => removePhoto(user.uid)}>
              Remove photo
            </button>
          )}
          <PhotoCropper source={picked} uid={user.uid} onClose={() => setPicked(null)} />
        </div>
      )}
      {club && rec && <MyTeam uid={user.uid} name={name} team={rec.team ?? null} teams={teams} />}
      {club && mode.role !== 'sponsor' && (
        <fieldset className="choices">
          <legend>Grade</legend>
          <div className="segmented cols-4">
            {GRADES.map((g) => (
              <label key={g} className="chip">
                <input type="radio" name="grade" checked={rec?.grade === g} onChange={() => setGrade(g)} />
                <span>{g}th</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {club && <p className="hint">Your photo and grade show in Who’s Who in the Library.</p>}
    </section>
  )
}

// Sponsor switch: let every member edit plans, not just officers. Off unless turned on.
function MembersCanEdit({ on }: { on: boolean }) {
  const [error, setError] = useState(false)
  const flip = () => {
    setError(false)
    save({ membersCanEdit: !on }).catch(() => setError(true))
  }
  return (
    <div className="set-switch">
      <div className="set-row-text">
        <span className="set-row-title" id="members-edit-label">
          Members can edit plans
        </span>
        <span className="set-row-sum" id="members-edit-hint">
          {on
            ? 'On. Every member can change events, segments, tasks and partners. Sign-off and overrides stay with sponsors.'
            : 'Off. Only officers and sponsors change plans. Members tick off their own tasks.'}
        </span>
        {error && (
          <span className="error" role="alert">
            That didn’t save. Check your connection and try again.
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="members-edit-label"
        aria-describedby="members-edit-hint"
        className="switch"
        onClick={flip}
      >
        <span className="switch-knob" />
      </button>
    </div>
  )
}

export function Settings({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  const state = useSettings()
  const sponsor = mode.can('manageClub')
  const club = mode.can('viewEvents')

  return (
    <div className="stack settings">
      <Profile user={user} />

      <section className="card" aria-label="Look">
        <LookPicker />
      </section>

      {state.status === 'error' && (
        <p className="error" role="alert">
          Settings didn’t load. Check your connection, then reload.
        </p>
      )}
      {state.status === 'missing' && sponsor && (
        <section className="empty">
          <h2 className="empty-title">Club settings aren’t set up yet</h2>
          <p className="empty-text">They hold the defaults for every event. Run the seed script once to create them.</p>
        </section>
      )}

      {state.status === 'ready' && sponsor && (
        <section className="set-section" aria-labelledby="club-heading">
          <h2 id="club-heading" className="set-heading">
            Club
          </h2>
          <div className="set-group">
            <MembersCanEdit on={state.settings.membersCanEdit === true} />
            <Club s={state.settings} canEdit />
            <ClubEmails schoolDomain={state.settings.schoolDomain} />
            <Principles s={state.settings} canEdit />
          </div>
        </section>
      )}

      {state.status === 'ready' && club && (
        <section className="set-section" aria-labelledby="rules-heading">
          <h2 id="rules-heading" className="set-heading">
            Event rules
          </h2>
          <p className="hint">{sponsor ? 'The defaults every event starts from.' : 'The defaults every event starts from. Only sponsors change them.'}</p>
          <div className="set-group">
            <PepRallyClock s={state.settings} canEdit={sponsor} />
            <Countdown s={state.settings} canEdit={sponsor} kind="pepRally" />
            <PhaseBoxes s={state.settings} canEdit={sponsor} />
            <Countdown s={state.settings} canEdit={sponsor} kind="homeGame" />
            <ReadinessGate s={state.settings} canEdit={sponsor} />
            <EnergyWarnings s={state.settings} canEdit={sponsor} />
            {!sponsor && <Principles s={state.settings} canEdit={false} />}
            <GymAddresses s={state.settings} canEdit={sponsor} />
          </div>
        </section>
      )}

      <button className="button secondary sign-out" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  )
}
