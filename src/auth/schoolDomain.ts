// True when the email belongs to the school domain (exact match, not a lookalike).
export function isSchoolEmail(email: string | null | undefined, domain: string): boolean {
  if (!email) return false
  const at = email.lastIndexOf('@')
  if (at < 1) return false
  return email.slice(at + 1).toLowerCase() === domain.toLowerCase()
}
