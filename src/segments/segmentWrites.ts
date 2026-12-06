// What a save writes. If the edit leaves required fields empty on a Ready segment, the same
// write moves it back to Not ready (the security rules refuse anything else).
import { missingFields } from '../../shared/readiness'
import type { Segment, SegmentType } from '../../shared/types'

// Fields the form edits. Status, order and stamps are handled separately.
export const EDITABLE = [
  'title', 'ownerUid', 'minutes', 'energy', 'crowdRole', 'crowdAction', 'transitionOut', 'phase',
  'howToPlay', 'winCondition', 'players', 'supplies', 'suppliesNone', 'songLink', 'songNone', 'setupResetOwnerUid', 'gameId',
  'performers', 'mediaLink', 'mediaNone', 'startCue',
  'honorees', 'nameListLink', 'presenterUid', 'walkupLink', 'walkupNone',
  'speaker', 'keyMessage',
] as const

export type SaveResult = { update: Record<string, unknown>; droppedToNotReady: string[]; newGame?: boolean }

// Firestore refuses undefined, so empty values are written as '' or removed from lists.
function clean(draft: Segment): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of EDITABLE) {
    const v = (draft as Record<string, unknown>)[k]
    if (v === undefined) continue
    if (k === 'howToPlay') out[k] = (v as string[]).map((s) => s.trim()).filter(Boolean)
    else if (k === 'supplies') out[k] = (v as Segment['supplies'])!.filter((s) => s.item.trim() || s.bringerUid)
    else if (typeof v === 'string') out[k] = v.trim()
    else out[k] = v
  }
  return out
}

export function prepareSave(current: Segment, draft: Segment, infoCapMin: number): SaveResult {
  const update = clean(draft)
  const next = { ...current, ...update } as Segment
  const missing = missingFields(next, infoCapMin)
  // A newly picked Game Bank game is a starting point, never a finished segment.
  if (current.status === 'ready' && draft.gameId && draft.gameId !== current.gameId) {
    return { update: { ...update, status: 'notReady', overrideReason: '' }, droppedToNotReady: missing, newGame: true }
  }
  if (current.status === 'ready' && missing.length > 0) {
    // An override no longer covers changed content, so it goes too.
    return { update: { ...update, status: 'notReady', overrideReason: '' }, droppedToNotReady: missing }
  }
  return { update, droppedToNotReady: [] }
}

export function newSegment(type: SegmentType, order: number, phase?: Segment['phase']): Segment {
  return {
    type,
    order,
    ...(phase ? { phase } : {}),
    status: 'notReady',
    title: '',
    ...(type === 'game' ? { howToPlay: [''], supplies: [] } : {}),
  }
}

export const TYPE_LABELS: Record<SegmentType, string> = {
  game: 'Game',
  hype: 'Hype or performance',
  recognition: 'Recognition',
  info: 'Info',
}
