// The roles table from CLAUDE.md as one function, so every screen asks the same question.
// The security rules enforce the same table on the server. This only decides what the screen shows.

export type Role = 'sponsor' | 'officer' | 'member' | 'viewer'

export type Action =
  | 'viewEvents'
  | 'editPlan' // events, segments, tasks, coordination
  | 'markReady'
  | 'overrideGate'
  | 'signOff' // final sign-off, unlock a locked run sheet
  | 'markOwnTaskDone'
  | 'submitDebrief'
  | 'seeDebriefResults' // viewers get averages only
  | 'useCoach'
  | 'manageClub' // assign roles, edit settings, manage roster

const TABLE: Record<Action, Role[]> = {
  viewEvents: ['sponsor', 'officer', 'member', 'viewer'],
  editPlan: ['sponsor', 'officer'],
  markReady: ['sponsor', 'officer'],
  overrideGate: ['sponsor'],
  signOff: ['sponsor'],
  markOwnTaskDone: ['sponsor', 'officer', 'member'],
  submitDebrief: ['member'],
  seeDebriefResults: ['sponsor', 'officer', 'member', 'viewer'],
  useCoach: ['sponsor', 'officer'],
  manageClub: ['sponsor'],
}

export function can(role: Role, action: Action): boolean {
  return TABLE[action].includes(role)
}

// The role a person acts with right now. An officer whose term has ended (officerUntil, in ms)
// is a member until a sponsor carries them over. Anything unknown is a viewer.
export function effectiveRole(claimRole: unknown, officerUntil: unknown, now = Date.now()): Role {
  if (claimRole === 'sponsor' || claimRole === 'member') return claimRole
  if (claimRole === 'officer') {
    return typeof officerUntil === 'number' && now < officerUntil ? 'officer' : 'member'
  }
  return 'viewer'
}

// Who sees the edit and view toggle and "Preview as viewer".
export function isEditorRole(role: Role): boolean {
  return can(role, 'editPlan')
}

export const ROLE_LABELS: Record<Role, string> = {
  sponsor: 'Sponsor',
  officer: 'Officer',
  member: 'Member',
  viewer: 'Viewer',
}
