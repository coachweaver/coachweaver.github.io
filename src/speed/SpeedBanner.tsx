import { phaseOf } from '../../shared/speed'
import { useCurrentSession, useNow } from './speedData'

// On the Game Bank: when a Speed Dating session is open, one tap joins it.
export function SpeedBanner() {
  const s = useCurrentSession()
  const now = useNow(5000)
  if (s.status !== 'ready' || !s.data) return null
  const phase = phaseOf(s.data, now)
  if (phase !== 'lobby' && phase !== 'live') return null
  return (
    <a className="speed-banner" href="#/speed">
      <span>
        <strong>Speed Dating is {phase === 'lobby' ? 'open' : 'on'}</strong>
        <span>Review games blind, 5 at a time</span>
      </span>
      <span className="speed-banner-go">Join</span>
    </a>
  )
}
