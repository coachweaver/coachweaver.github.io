// First and last names. Old records only have a display name, so split it once.
export function splitName(displayName: string): { first: string; last: string } {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  return { first: parts[0] ?? '', last: parts.slice(1).join(' ') }
}

export function joinName(first: string, last: string): string {
  return [first.trim(), last.trim()].filter(Boolean).join(' ')
}

// What the club sees: a sponsor's shown-as name ("Coach Weaver"), or first and last.
export function shownName(first: string, last: string, shownAs?: string): string {
  return shownAs?.trim() || joinName(first, last)
}

export function namesOf(p: { firstName?: string; lastName?: string; displayName?: string; name?: string }) {
  if (p.firstName || p.lastName) return { first: p.firstName ?? '', last: p.lastName ?? '' }
  return splitName(p.displayName ?? p.name ?? '')
}
