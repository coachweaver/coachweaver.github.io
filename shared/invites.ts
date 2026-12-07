// A sponsor pastes a list of club members' school emails. Each one becomes an invite: the
// person is a Member the first time they sign in. Accepts "Name <email>" and bare emails,
// separated by commas, semicolons or new lines. Pure, so it is easy to test.

export type Invite = { email: string; name: string }

export function parseInvites(text: string, domain: string): { invites: Invite[]; rejected: string[] } {
  const d = domain.toLowerCase()
  const seen = new Set<string>()
  const invites: Invite[] = []
  const rejected: string[] = []
  for (const raw of text.split(/[,;\n]+/)) {
    const part = raw.trim()
    if (!part) continue
    const m = /^(.*?)<\s*([^>\s]+)\s*>$/.exec(part)
    const email = (m ? m[2] : part).toLowerCase()
    const name = m ? m[1].trim().replace(/^"|"$/g, '') : ''
    if (!/^[^@\s]+@[^@\s]+$/.test(email) || email.split('@')[1] !== d) {
      rejected.push(part)
      continue
    }
    if (seen.has(email)) continue
    seen.add(email)
    invites.push({ email, name })
  }
  return { invites, rejected }
}
