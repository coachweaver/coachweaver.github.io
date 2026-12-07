// Every pep rally's 30 minutes, one tick per minute. Gold ticks are the locked logistics
// minutes, outlined lane-blue ticks are show time. The 2 + 1 split of the 3 locked minutes
// matches the Settings defaults. The sign-in screen can't read settings (only signed-in
// school accounts can), so these stay fixed here.
const TOTAL_MIN = 30
const SEATING_MIN = 2
const DISMISSAL_MIN = 1
const SHOW_MIN = TOTAL_MIN - SEATING_MIN - DISMISSAL_MIN

export function RallyClock() {
  const ticks = Array.from({ length: TOTAL_MIN }, (_, i) =>
    i < SEATING_MIN || i >= TOTAL_MIN - DISMISSAL_MIN ? 'locked' : 'open',
  )

  return (
    <section className="clock" aria-label={`Every pep rally runs ${TOTAL_MIN} minutes. ${SHOW_MIN} are show time.`}>
      <p className="clock-time">
        <span className="num">{SHOW_MIN}:00</span>
        <span className="of">of show time in every {TOTAL_MIN}-minute pep rally</span>
      </p>
      <div className="ticks" aria-hidden="true">
        {ticks.map((kind, i) => (
          <span key={i} className={`tick ${kind}`} />
        ))}
      </div>
      <div className="tick-labels" aria-hidden="true">
        <span className="start">Seating</span>
        <span className="end">Dismissal</span>
      </div>
    </section>
  )
}
