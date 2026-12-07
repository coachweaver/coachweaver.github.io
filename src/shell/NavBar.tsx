export type Tab = 'events' | 'library' | 'mine'

// Three buttons within thumb reach. Plans and My stuff are the two halves of one bar. Library
// is the round button raised over the middle, where the halves meet. Library is the one page
// everyone at school can open, so it sits at the center and stands out.
const icon = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

// A plan board: a clipboard whose lines lean like the logo's lanes.
const PlansIcon = () => (
  <svg {...icon}>
    <rect x="4.5" y="4.5" width="15" height="16" rx="2.5" />
    <path d="M9 3.5h6v2.5H9zM9.5 11h6M8.5 14.5h6M7.5 18h4" />
  </svg>
)
const LibraryIcon = () => (
  <svg {...icon} width={24} height={24}>
    <path d="M12 6.5c-2-1.6-4.8-2-8-1.5v13c3.2-.5 6 0 8 1.5 2-1.5 4.8-2 8-1.5V5c-3.2-.5-6-.1-8 1.5zM12 6.5v13" />
  </svg>
)
const MineIcon = () => (
  <svg {...icon}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 19.5c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
  </svg>
)

export function NavBar({ current }: { current: Tab }) {
  const at = (t: Tab) => (t === current ? 'page' : undefined)
  return (
    <nav className="dock" aria-label="Main">
      <div className="dock-inner">
        <div className="dock-bar">
          <a className="dock-side left" href="#/events" aria-current={at('events')}>
            <PlansIcon />
            <span>Plans</span>
          </a>
          <a className="dock-side right" href="#/mine" aria-current={at('mine')}>
            <span>My stuff</span>
            <MineIcon />
          </a>
        </div>
        <a className="dock-hub" href="#/library" aria-current={at('library')}>
          <LibraryIcon />
          <span>Library</span>
        </a>
      </div>
    </nav>
  )
}
