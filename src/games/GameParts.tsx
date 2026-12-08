// Pieces shared by the Game Bank in the Library, the picker on a game segment and Speed Dating.
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import type { Game, GameSource } from './gameLogic'

export function PeopleIcon() {
  return (
    <svg className="people-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.4c1.6.7 2.6 2.2 3 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function TrophyIcon() {
  return (
    <svg className="trophy-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

// The card body, in the order players read it: the goal, who plays, how to win, how to play, rules.
// Each part has its own look so it reads at a glance: the one-liner big, who plays as a tag, how to
// win in gold (it's what the crowd watches), the steps numbered on the logo's slant, rules in ember.
// No title here: Speed Dating deals it blind, and the Library puts the title above it.
// playFirst (Speed Dating): what it is, how to play, how to win, then who plays. Elsewhere the
// Library order stays.
export function GameFace({ game, compact, playFirst }: { game: Game; compact?: boolean; playFirst?: boolean }) {
  const who = (
    <>
      {game.whoPlays && (
        <p className="game-who">
          <PeopleIcon />
          <span>{game.whoPlays}</span>
        </p>
      )}
    </>
  )
  const win = (
    <>
      {game.howToWin && (
        <div className="game-win">
          <TrophyIcon />
          <div>
            <h3>How to win</h3>
            <p>{game.howToWin}</p>
          </div>
        </div>
      )}
    </>
  )
  const play = (
    <>
      {game.howToPlay.length > 0 && (
        <div className="game-part">
          <h3>How to play</h3>
          <ol className="game-steps">
            {game.howToPlay.map((s, i) => (
              <li key={i}>
                <span className="step-n" aria-hidden="true">
                  <span>{i + 1}</span>
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  )
  return (
    <div className={`game-face${compact ? ' compact' : ''}`}>
      <p className="game-one-liner">{game.oneLiner}</p>
      {playFirst ? (
        <>
          {play}
          {win}
          {who}
        </>
      ) : (
        <>
          {who}
          {win}
          {play}
        </>
      )}
      {game.rules.length > 0 && (
        <div className="game-part rules">
          <h3>Rules</h3>
          <ul className="game-rules">
            {game.rules.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Where the game came from, for sponsors: the year and any edit note. No link to the original
// Google Doc, because students can't open it (owner, Dec 8, 2026).
export function GameSourceNote({ id }: { id: string }) {
  const src = useLiveDoc<GameSource>(doc(db, 'gameSources', id), [id])
  if (src.status !== 'ready' || !src.data) return null
  const s = src.data
  return (
    <div className="game-source" role="note">
      <strong>Source, sponsors only</strong>
      {s.sourceYear && <p>From the {s.sourceYear} doc.</p>}
      {s.sourceEditNote && <p>{s.sourceEditNote}</p>}
    </div>
  )
}
