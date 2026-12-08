import { teamsOf } from '../../shared/types'
import { useId, useMemo, useRef, useState } from 'react'
import type { Person } from '../events/data'

// Type-ahead person picker. Shows the club roster first; typing searches everyone.
// Stores a uid, shows a display name. Keyboard: arrows move, Enter picks, Escape closes.
export function OwnerPicker({
  id,
  label,
  value,
  onChange,
  people,
  hideLabel,
}: {
  id: string
  label: string
  value?: string
  onChange: (uid: string) => void
  people: Person[]
  hideLabel?: boolean
}) {
  const listId = useId()
  const current = people.find((p) => p.id === value)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const options = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? people.filter((p) => p.displayName.toLowerCase().includes(q)) : people.filter((p) => p.onRoster || p.role === 'sponsor')
    return list.slice(0, 8)
  }, [people, query])

  function pick(p: Person) {
    onChange(p.id)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="field picker">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={current ? current.displayName : 'Type a name'}
        value={open ? query : current?.displayName ?? ''}
        onFocus={() => {
          setOpen(true)
          setActive(0)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, options.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && open && options[active]) {
            e.preventDefault()
            pick(options[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {open && (
        <ul className="picker-list" id={listId} role="listbox" aria-label={label}>
          {options.length === 0 && <li className="picker-empty">No one by that name has signed in yet.</li>}
          {options.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`picker-option${i === active ? ' active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(p)
              }}
            >
              <span>{p.displayName}</span>
              {teamsOf(p).length > 0 && <span className="picker-team">{teamsOf(p).join(', ')}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
