import { createContext, useContext, useState, type ReactNode } from 'react'
import { can, isEditorRole, type Action, type Role } from '../lib/permissions'

type Mode = {
  role: Role // the person's real role
  previewing: boolean // an editor looking at the app the way a viewer sees it
  setPreviewing: (on: boolean) => void
  viewRole: Role // the role the screen is drawn for
  can: (action: Action) => boolean
}

const ModeContext = createContext<Mode | null>(null)

// Every screen draws controls from mode.can(...). In view mode (a viewer, or an editor
// previewing as one) the edit controls are not rendered at all, not just disabled.
export function ModeProvider({ role, children }: { role: Role; children: ReactNode }) {
  const [previewing, setPreviewingState] = useState(false)
  const allowedToPreview = isEditorRole(role)
  const isPreviewing = previewing && allowedToPreview
  const viewRole: Role = isPreviewing ? 'viewer' : role

  const value: Mode = {
    role,
    previewing: isPreviewing,
    setPreviewing: (on) => setPreviewingState(on && allowedToPreview),
    viewRole,
    can: (action) => can(viewRole, action),
  }
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
}

export function useMode(): Mode {
  const mode = useContext(ModeContext)
  if (!mode) throw new Error('useMode must be used inside ModeProvider')
  return mode
}
