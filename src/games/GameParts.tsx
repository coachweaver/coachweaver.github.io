// Pieces shared by the Game Bank in the Library, the picker on a game segment and Speed Dating.
import { doc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { holidayName, type Game, type GameSource } from './gameLogic'

export function PeopleIcon() {
  return (
    <svg className="people-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.4c1.6.7 2.6 2.2 3 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function HolidayTag({ seasonal }: { seasonal: string | null }) {
  if (!seasonal) return null
  return <span className="holiday-tag">Holiday game · {holidayName(seasonal)}</span>
}

// The card body, in the order players read it: the goal, who plays, how to win, how to play, rules.
// No title here: Speed Dating deals it blind, and the Library puts the title above it.
export function GameFace({ game, compact }: { game: Game; compact?: boolean }) {
  return (
    <div className={`game-face${compact ? ' compact' : ''}`}>
      <p className="game-one-liner">{game.oneLiner}</p>
      <HolidayTag seasonal={game.seasonal} />
      {game.whoPlays && (
        <p className="game-who">
          <PeopleIcon />
          <span>{game.whoPlays}</span>
        </p>
      )}
      {game.howToWin && (
        <div className="game-block win">
          <h3>How to win</h3>
          <p>{game.howToWin}</p>
        </div>
      )}
      {game.howToPlay.length > 0 && (
        <div className="game-block">
          <h3>How to play</h3>
          <ul className="game-bullets">
            {game.howToPlay.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {game.rules.length > 0 && (
        <div className="game-block">
          <h3>Rules</h3>
          <ul className="game-bullets">
            {game.rules.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Where the game came from, for sponsors: the year, the original Google Doc and any edit note.
export function GameSourceNote({ id }: { id: string }) {
  const src = useLiveDoc<GameSource>(doc(db, 'gameSources', id), [id])
  if (src.status !== 'ready' || !src.data) return null
  const s = src.data
  return (
    <div className="game-source" role="note">
      <strong>Source, sponsors only</strong>
      <p>
        {s.sourceYear ? `From the ${s.sourceYear} doc. ` : ''}
        {s.sourceDoc && (
          <a href={s.sourceDoc} target="_blank" rel="noreferrer">
            Open the original
          </a>
        )}
      </p>
      {s.sourceEditNote && <p>{s.sourceEditNote}</p>}
    </div>
  )
}
