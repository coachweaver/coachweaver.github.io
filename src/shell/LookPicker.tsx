import { useTheme, type ThemeChoice } from './theme'

const LOOKS: [ThemeChoice, string][] = [
  ['system', 'Device'],
  ['light', 'Light'],
  ['dark', 'Dark'],
]

// Saved on this device only. Device follows the phone's own light or dark setting.
export function LookPicker() {
  const [theme, setTheme] = useTheme()
  return (
    <fieldset className="choices">
      <legend>Look on this device</legend>
      <div className="segmented">
        {LOOKS.map(([value, label]) => (
          <label key={value} className="chip">
            <input type="radio" name="look" value={value} checked={theme === value} onChange={() => setTheme(value)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
