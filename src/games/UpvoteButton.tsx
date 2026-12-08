import { useState } from 'react'

// One upvote per person per game. Tap again to take it back. The count is everyone's.
export function UpvoteButton({ count, on, onToggle, title, big }: { count: number; on: boolean; onToggle: () => Promise<void>; title: string; big?: boolean }) {
  const [failed, setFailed] = useState(false)
  return (
    <button
      type="button"
      className={`upvote${on ? ' is-on' : ''}${big ? ' big' : ''}`}
      aria-pressed={on}
      aria-label={`${on ? 'Remove your upvote from' : 'Upvote'} ${title}. ${count} ${count === 1 ? 'upvote' : 'upvotes'}`}
      onClick={() => {
        setFailed(false)
        onToggle().catch(() => setFailed(true))
      }}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M9 3l6 7h-4v5H7v-5H3z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      <span className="upvote-count">{count}</span>
      {big && <span>{on ? 'Upvoted' : 'Upvote'}</span>}
      {failed && <span className="visually-hidden" role="alert">That upvote didn’t save. Try again.</span>}
    </button>
  )
}
