export type Tab = 'events' | 'sports' | 'mine' | 'roster' | 'settings'

// Bottom tab bar, within thumb reach on a phone. Text labels only: there are at most five
// tabs, and words are clearer than icons for Sports, My stuff and Roster.
export function NavBar({
  tabs,
  current,
  onChange,
  titles,
}: {
  tabs: Tab[]
  current: Tab
  onChange: (tab: Tab) => void
  titles: Record<Tab, string>
}) {
  return (
    <nav className="navbar" aria-label="Main">
      {tabs.map((t) => (
        <button
          key={t}
          className="nav-tab"
          aria-current={t === current ? 'page' : undefined}
          onClick={() => onChange(t)}
        >
          {titles[t]}
        </button>
      ))}
    </nav>
  )
}
