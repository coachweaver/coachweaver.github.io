// Which required fields a segment is missing. The security rules enforce the same checks
// (one hardcoded function per type), so the screen and the database always agree.
import type { Segment, SegmentType } from './types.js'
import { MAX_SUPPLIES } from './types.js'

export const UNIVERSAL_FIELDS = ['title', 'ownerUid', 'minutes', 'energy', 'crowdRole', 'crowdAction', 'transitionOut'] as const

export const TYPE_FIELDS: Record<SegmentType, readonly string[]> = {
  game: ['howToPlay', 'winCondition', 'players', 'supplies', 'songLink', 'setupResetOwnerUid'],
  hype: ['performers', 'mediaLink', 'startCue'],
  recognition: ['honorees', 'nameListLink', 'presenterUid', 'walkupLink'],
  info: ['speaker', 'keyMessage'],
}

export const FIELD_LABELS: Record<string, string> = {
  title: 'Title',
  ownerUid: 'Owner',
  minutes: 'Minutes',
  energy: 'Energy',
  crowdRole: 'Crowd role',
  crowdAction: 'What the crowd does',
  transitionOut: 'Transition out',
  howToPlay: 'How to play',
  winCondition: 'Win condition',
  players: 'Players',
  supplies: 'Supplies',
  songLink: 'Song',
  setupResetOwnerUid: 'Setup and reset',
  performers: 'Performers',
  mediaLink: 'Song or media',
  startCue: 'Start cue',
  honorees: 'Who is recognized',
  nameListLink: 'Name list link',
  presenterUid: 'Presenter',
  walkupLink: 'Walk-up music',
  speaker: 'Speaker',
  keyMessage: 'Key message',
}

const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0

export function isDriveLink(url: unknown): boolean {
  return typeof url === 'string' && /^https:\/\/(drive|docs)\.google\.com\//.test(url)
}

function supplyOk(s: unknown): boolean {
  const x = s as { item?: unknown; bringerUid?: unknown } | null
  return !!x && filled(x.item) && filled(x.bringerUid)
}

// True when one field passes its check.
function fieldOk(seg: Segment, field: string, infoCapMin: number): boolean {
  switch (field) {
    case 'minutes':
      return (
        typeof seg.minutes === 'number' && seg.minutes > 0 && (seg.type !== 'info' || seg.minutes <= infoCapMin)
      )
    case 'energy':
      return Number.isInteger(seg.energy) && seg.energy! >= 1 && seg.energy! <= 5
    case 'crowdRole':
      return seg.crowdRole === 'watch' || seg.crowdRole === 'cheer' || seg.crowdRole === 'play'
    case 'howToPlay': {
      const steps = seg.howToPlay
      return Array.isArray(steps) && steps.length >= 1 && steps.length <= 3 && steps.every(filled)
    }
    case 'supplies':
      return (
        seg.suppliesNone === true ||
        (Array.isArray(seg.supplies) &&
          seg.supplies.length > 0 &&
          seg.supplies.length <= MAX_SUPPLIES &&
          seg.supplies.every(supplyOk))
      )
    case 'songLink':
      return seg.songNone === true || filled(seg.songLink)
    case 'mediaLink':
      return seg.mediaNone === true || filled(seg.mediaLink)
    case 'walkupLink':
      return seg.walkupNone === true || filled(seg.walkupLink)
    case 'nameListLink':
      return isDriveLink(seg.nameListLink)
    default:
      return filled((seg as Record<string, unknown>)[field])
  }
}

export function requiredFields(type: SegmentType): string[] {
  return [...UNIVERSAL_FIELDS, ...TYPE_FIELDS[type]]
}

export function missingFields(seg: Segment, infoCapMin: number): string[] {
  return requiredFields(seg.type).filter((f) => !fieldOk(seg, f, infoCapMin))
}

// "X of Y required" for the card.
export function requiredCount(seg: Segment, infoCapMin: number): { filled: number; total: number } {
  const total = requiredFields(seg.type).length
  return { filled: total - missingFields(seg, infoCapMin).length, total }
}

// A plain-language reason for each missing field, for the Mark ready sheet.
export function missingReason(seg: Segment, field: string, infoCapMin: number): string {
  if (field === 'minutes' && seg.type === 'info' && typeof seg.minutes === 'number' && seg.minutes > infoCapMin) {
    return `Info segments can run ${infoCapMin} minutes at most.`
  }
  if (field === 'nameListLink' && filled(seg.nameListLink)) return 'Use a Google Drive or Docs link.'
  if (field === 'howToPlay' && Array.isArray(seg.howToPlay) && seg.howToPlay.length > 3) return 'Use 3 steps or fewer.'
  if (field === 'supplies' && Array.isArray(seg.supplies) && seg.supplies.length > 0) {
    return seg.supplies.length > MAX_SUPPLIES ? `List ${MAX_SUPPLIES} supplies or fewer.` : 'Each supply needs a name and who brings it.'
  }
  if (field === 'songLink' || field === 'mediaLink' || field === 'walkupLink') return 'Add a link, or choose none.'
  if (field === 'supplies') return 'List what’s needed, or choose none needed.'
  return 'Fill this in.'
}
