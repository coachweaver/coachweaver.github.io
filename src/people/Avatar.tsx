import type { Team } from '../../shared/types'
import { TEAM_CLASS } from '../tasks/TaskRow'

// A round photo, or the person's initials on their first team's colour until they add one.
export function Avatar({ name, photo, team, size = 48 }: { name: string; photo?: string; team?: Team | null; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <span className={`avatar ${team ? TEAM_CLASS[team] : ''}`} style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden="true">
      {photo ? <img src={photo} alt="" width={size} height={size} /> : initials || '?'}
    </span>
  )
}
