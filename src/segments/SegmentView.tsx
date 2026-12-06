import type { Segment } from '../../shared/types'

// Read-only details. View mode renders no edit controls at all.
export function SegmentView({ seg, name }: { seg: Segment; name: (uid?: string) => string }) {
  const rows: [string, React.ReactNode][] = []
  const add = (label: string, v: React.ReactNode) => {
    if (v !== undefined && v !== null && v !== '') rows.push([label, v])
  }
  const link = (url?: string, none?: boolean, noneText = 'None') =>
    none ? noneText : url ? <a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '').slice(0, 40)}</a> : undefined
  add('Crowd', seg.crowdRole ? `${seg.crowdRole[0].toUpperCase()}${seg.crowdRole.slice(1)}${seg.crowdAction ? `: ${seg.crowdAction}` : ''}` : seg.crowdAction)
  if (seg.type === 'game') {
    add('How to play', seg.howToPlay?.length ? <ol className="steps">{seg.howToPlay.map((s, i) => <li key={i}>{s}</li>)}</ol> : undefined)
    add('Win condition', seg.winCondition)
    add('Players', seg.players)
    add('Supplies', seg.suppliesNone ? 'None needed' : seg.supplies?.length ? seg.supplies.map((s) => `${s.qty} ${s.item}${s.bringerUid ? ` (${name(s.bringerUid)})` : ''}`).join(', ') : undefined)
    add('Song', link(seg.songLink, seg.songNone, 'No music'))
    add('Setup and reset', name(seg.setupResetOwnerUid))
  }
  if (seg.type === 'hype') {
    add('Performers', seg.performers)
    add('Song or media', link(seg.mediaLink, seg.mediaNone))
    add('Start cue', seg.startCue)
  }
  if (seg.type === 'recognition') {
    add('Recognized', seg.honorees)
    add('Name list', link(seg.nameListLink))
    add('Presenter', name(seg.presenterUid))
    add('Walk-up music', link(seg.walkupLink, seg.walkupNone, 'No music'))
  }
  if (seg.type === 'info') {
    add('Speaker', seg.speaker)
    add('Key message', seg.keyMessage)
  }
  add('Transition out', seg.transitionOut)
  if (seg.overrideReason) add('Sponsor override', seg.overrideReason)

  if (rows.length === 0) return <p className="hint">No details yet. Edit to add how it runs and what the crowd does.</p>
  return (
    <dl className="facts seg-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
