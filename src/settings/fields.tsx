import { useId, useState } from 'react'

// A whole-number field. It keeps what was typed while typing, and hands back NaN for anything
// that isn't a whole number, so the section's checks can name the problem.
export function NumberField({
  label,
  value,
  onChange,
  suffix,
  hideLabel,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  suffix?: string
  hideLabel?: boolean
}) {
  const id = useId()
  const [text, setText] = useState(Number.isNaN(value) ? '' : String(value))
  return (
    <div className="num-field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <div className="num-row">
        <input
          id={id}
          className="input num"
          inputMode="numeric"
          pattern="[0-9]*"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            const t = e.target.value.trim()
            onChange(/^\d+$/.test(t) ? Number(t) : NaN)
          }}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
    </div>
  )
}

export function TextField({
  label,
  value,
  onChange,
  hideLabel,
}: {
  label: string
  value: string
  onChange: (s: string) => void
  hideLabel?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </div>
  )
}
