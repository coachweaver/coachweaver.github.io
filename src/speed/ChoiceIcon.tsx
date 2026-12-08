import type { Choice } from '../../shared/speed'

// Keep ✓, Revise ✎, Scrap ✕. Always shown with the word, so colour never carries the meaning alone.
export function ChoiceIcon({ choice, size = 18 }: { choice: Choice; size?: number }) {
  return (
    <svg className="choice-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {choice === 'keep' && <path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      {choice === 'revise' && (
        <path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5Zm9-12.5l3 3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {choice === 'scrap' && <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  )
}
