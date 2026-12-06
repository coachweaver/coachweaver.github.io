import type { User } from 'firebase/auth'
import { ROLE_LABELS } from '../lib/permissions'
import { useMode } from '../shell/ModeContext'

export function Settings({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const mode = useMode()
  return (
    <div className="stack">
      <section className="card" aria-labelledby="you-heading">
        <h2 id="you-heading" className="card-title">
          You
        </h2>
        <dl className="facts">
          <div>
            <dt>Name</dt>
            <dd>{user.displayName ?? user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{ROLE_LABELS[mode.role]}</dd>
          </div>
        </dl>
        <button className="button secondary" onClick={onSignOut}>
          Sign out
        </button>
      </section>
    </div>
  )
}
