import { useMode } from '../shell/ModeContext'

// Event planning is built in Phase 3. Until then this screen says what it will be for.
export function Events() {
  const mode = useMode()
  return (
    <section className="empty">
      <h2 className="empty-title">No events yet</h2>
      {mode.can('editPlan') ? (
        <p className="empty-text">
          This is where officers plan each pep rally and home game, segment by segment. Creating events opens in
          the next update.
        </p>
      ) : (
        <p className="empty-text">
          Upcoming pep rallies and home games show up here once officers start planning them.
        </p>
      )}
    </section>
  )
}
