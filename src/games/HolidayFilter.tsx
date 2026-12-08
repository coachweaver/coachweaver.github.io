import type { GameFilter } from './gameLogic'

const OPTIONS: { key: GameFilter['holiday']; label: string }[] = [
  { key: 'any', label: 'All' },
  { key: 'none', label: 'Any time' },
  { key: 'only', label: 'Holiday' },
]

// All games, only the ones that work any time of year, or only holiday games.
export function HolidayFilter({ value, onChange, name }: { value: GameFilter['holiday']; onChange: (v: GameFilter['holiday']) => void; name: string }) {
  return (
    <fieldset className="choices">
      <legend className="visually-hidden">When it fits</legend>
      <div className="segmented">
        {OPTIONS.map((o) => (
          <label key={o.key} className="chip">
            <input type="radio" name={`${name}-holiday`} checked={value === o.key} onChange={() => onChange(o.key)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
