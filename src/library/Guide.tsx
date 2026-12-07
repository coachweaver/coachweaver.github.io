import { useSettings } from '../settings/useSettings'
import { DEFAULT_SETTINGS, MILESTONE_LABELS, type AppSettings } from '../lib/settingsDefaults'
import { MILESTONE_ORDER } from '../../shared/milestones'
import { FIELD_LABELS, TYPE_FIELDS, UNIVERSAL_FIELDS } from '../../shared/readiness'
import type { MilestoneKey } from '../../shared/types'

const TYPE_NAMES = { game: 'Game', hype: 'Hype', recognition: 'Recognition', info: 'Info' } as const
// Fields that count as filled when the "none" box is ticked.
const NONE_OK: Record<string, string> = { supplies: 'or no supplies', songLink: 'or no song', mediaLink: 'or no media', walkupLink: 'or no walk-up music' }

function when(key: MilestoneKey, offset: number) {
  const n = Math.abs(offset)
  return `${n} ${n === 1 ? 'day' : 'days'} ${key === 'debriefClose' ? 'after' : 'before'}`
}

function Countdown({ s, kind }: { s: AppSettings; kind: 'pepRally' | 'homeGame' }) {
  const o = s.eventTypes[kind].milestoneOffsets
  return (
    <ol className="guide-steps">
      {MILESTONE_ORDER.map((k) => (
        <li key={k}>
          <strong>{MILESTONE_LABELS[k]}</strong> <span className="guide-when">{when(k, o[k])}</span>
        </li>
      ))}
    </ol>
  )
}

// How Pit Crew works, for new members and anyone who forgets. Numbers come from Settings,
// so the guide changes when a sponsor changes the rules.
export function Guide() {
  const state = useSettings()
  const s = state.status === 'ready' ? state.settings : DEFAULT_SETTINGS
  const rally = s.eventTypes.pepRally

  return (
    <div className="guide">
      <details className="guide-item" open>
        <summary>Getting around</summary>
        <dl className="facts">
          <div>
            <dt>Plans</dt>
            <dd>Every pep rally, home game and team meeting on the calendar. Open an event to see its segments, tasks, partners and countdown, or a meeting to see when, where and the agenda. Officers edit here.</dd>
          </div>
          <div>
            <dt>Library</dt>
            <dd>The sports schedule, the Game Bank and this guide. Teachers and students outside the club see only the schedule.</dd>
          </div>
          <div>
            <dt>My stuff</dt>
            <dd>Your tasks and segments, the roster for sponsors, and settings. Change light or dark mode and sign out in Settings.</dd>
          </div>
        </dl>
      </details>

      <details className="guide-item">
        <summary>Who can do what</summary>
        <dl className="facts">
          <div>
            <dt>Sponsors</dt>
            <dd>Everything officers do, plus final sign-off, overriding the Ready check with a reason, unlocking a run sheet, roles and settings.</dd>
          </div>
          <div>
            <dt>Officers</dt>
            <dd>Create and edit events, team meetings, segments, tasks and partners. Mark segments Ready. Ask Kevin the Crew Chief, an AI planning partner.</dd>
          </div>
          <div>
            <dt>Members</dt>
            <dd>See every plan and meeting, tick off their own tasks and answer the debrief after each event.</dd>
          </div>
          <div>
            <dt>Viewers</dt>
            <dd>Anyone else at school. They see the sports schedule only.</dd>
          </div>
        </dl>
      </details>

      <details className="guide-item">
        <summary>How an event comes together</summary>
        <p>Each event gets a countdown the day it’s created. The dates show on the event’s Countdown tab and on the club calendar.</p>
        <div className="guide-cols">
          <div>
            <h3 className="guide-sub">Pep rally</h3>
            <Countdown s={s} kind="pepRally" />
          </div>
          <div>
            <h3 className="guide-sub">Home game</h3>
            <Countdown s={s} kind="homeGame" />
          </div>
        </div>
        <p>Rehearse once with the timer. Lock the run sheet the day before, then print it. After the event, members answer the debrief.</p>
      </details>

      <details className="guide-item">
        <summary>What Ready needs</summary>
        <p>A segment can be marked Ready only when every field below is filled. An event is Ready when every segment is, and the clock isn’t over.</p>
        <h3 className="guide-sub">Every segment</h3>
        <p className="guide-fields">{UNIVERSAL_FIELDS.map((f) => FIELD_LABELS[f]).join(', ')}</p>
        {(Object.keys(TYPE_FIELDS) as (keyof typeof TYPE_FIELDS)[]).map((t) => (
          <div key={t}>
            <h3 className="guide-sub">{TYPE_NAMES[t]}</h3>
            <p className="guide-fields">
              {TYPE_FIELDS[t].map((f) => (NONE_OK[f] ? `${FIELD_LABELS[f]} (${NONE_OK[f]})` : FIELD_LABELS[f])).join(', ')}
              {t === 'info' ? `. Info runs ${s.infoCapMin} minutes at most.` : ''}
            </p>
          </div>
        ))}
      </details>

      <details className="guide-item">
        <summary>The pep rally clock</summary>
        <p>
          A rally is {rally.totalMin} minutes. {rally.logisticsBlocks.map((b) => `${b.name} takes ${b.min}`).join(' and ')}, which leaves{' '}
          <strong>{rally.showMin} minutes</strong> for segments. The strip at the top of a plan turns red when the segments run over.
        </p>
        <p>At a home game, each phase (pregame, breaks, halftime, postgame) has its own box of minutes, set by sport.</p>
      </details>

      <details className="guide-item">
        <summary>Energy</summary>
        <p>Every segment gets an energy score from 1 to 5. The plan warns when:</p>
        <ul className="guide-steps bullets">
          <li>The first segment is under {s.energyRules.openMin}</li>
          <li>The last segment is under {s.energyRules.closeMin}</li>
          <li>Two Info segments run back to back</li>
          <li>Two segments in a row are at {s.energyRules.lowThreshold} or lower</li>
        </ul>
      </details>

      {s.coachingPrinciples.length > 0 && (
        <details className="guide-item">
          <summary>Crew principles</summary>
          <p>Kevin the Crew Chief (AI) ties his advice back to these.</p>
          <ol className="guide-steps">
            {s.coachingPrinciples.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}
