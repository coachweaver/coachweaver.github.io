import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase'
import { effectiveRole, type Role } from '../lib/permissions'

type RoleState = { status: 'loading' } | { status: 'ready'; role: Role }

// Reads the role from the sign-in claim. When a sponsor changes someone's role, the setRole
// function stamps users/{uid}.roleUpdatedAt. Watching that stamp lets us refresh the
// sign-in right away, so the new role applies without signing out.
export function useRole(user: User): RoleState {
  const [state, setState] = useState<RoleState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    let claimRole: unknown
    let refreshedFor: unknown
    async function readClaim(forceRefresh: boolean) {
      const token = await user.getIdTokenResult(forceRefresh)
      claimRole = token.claims.role ?? 'viewer'
      if (!cancelled) setState({ status: 'ready', role: effectiveRole(token.claims.role, token.claims.officerUntil) })
    }

    readClaim(false)
    let lastStamp: number | undefined
    const stop = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        const stamp = snap.get('roleUpdatedAt')?.toMillis?.() as number | undefined
        const docRole = snap.get('role')
        if (lastStamp !== undefined && stamp !== lastStamp) readClaim(true)
        // An invited student's first record already says Member: pick up the new claim once.
        else if (docRole && claimRole !== undefined && docRole !== claimRole && refreshedFor !== docRole) {
          refreshedFor = docRole
          readClaim(true)
        }
        lastStamp = stamp ?? 0
      },
      () => {
        // No record yet (first sign-in, before onUserCreated runs). The claim still decides.
      },
    )
    return () => {
      cancelled = true
      stop()
    }
  }, [user])

  return state
}
