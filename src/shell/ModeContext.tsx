import { createContext, useContext, useState, type ReactNode } from 'react'
import { can, isEditorRole, type Action, type Role } from '../lib/permissions'
import { useSettings } from '../settings/useSettings'

type Mode = {
  role: Role // the person's real role
  guest: boolean // a visitor who hasn't signed in: the public schedule, nothing else
  previewing: boolean // an editor looking at the app the way a viewer sees it
  setPreviewing: (on: boolean) => void
  viewRole: Role // the role the screen is drawn for
  can: (action: Action) => boolean
}

const PLAN_ACTIONS: Action[] = ['editPlan', 'markReady']

const ModeContext = createContext<Mode | null>(null)

// Every screen draws controls from mode.can(...). In view mode (a viewer, or an editor
// previewing as one) the edit controls are not rendered at all, not just disabled.
export function ModeProvider({ role, guest = false, children }: { role: Role; guest?: boolean; children: ReactNode }) {
  const [previewing, setPreviewingState] = useState(false)
  const allowedToPreview = isEditorRole(role)
  const isPreviewing = previewing && allowedToPreview
  const viewRole: Role = isPreviewing ? 'viewer' : role
  // A sponsor can let members edit plans (Settings, "Members can edit plans"). The rules check
  // the same switch, so this only decides what the screen shows.
  const settings = useSettings(!guest)
  const membersPlan = settings.status === 'ready' && settings.settings.membersCanEdit === true

  const value: Mode = {
    role,
    guest,
    previewing: isPreviewing,
    setPreviewing: (on) => setPreviewingState(on && allowedToPreview),
    viewRole,
    can: (action) => can(viewRole, action) || (membersPlan && viewRole === 'member' && PLAN_ACTIONS.includes(action)),
  }
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
}

export function useMode(): Mode {
  const mode = useContext(ModeContext)
  if (!mode) throw new Error('useMode must be used inside ModeProvider')
  return mode
}
