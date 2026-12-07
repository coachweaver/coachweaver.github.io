// Which mark a sport gets, from the name on the athletic director's schedule
// ("Girls Basketball", "Cross Country") or on a home game event ("Basketball").

export type SportKind = 'basketball' | 'soccer' | 'volleyball' | 'tennis' | 'golf' | 'running' | 'swimming' | 'football' | 'baseball' | 'other'
export type SportTeam = 'boys' | 'girls' | 'everyone'

const KINDS: [RegExp, SportKind][] = [
  [/basketball/i, 'basketball'],
  [/soccer/i, 'soccer'],
  [/volleyball/i, 'volleyball'],
  [/tennis/i, 'tennis'],
  [/golf/i, 'golf'],
  [/cross country|track|running/i, 'running'],
  [/swim|dive|diving/i, 'swimming'],
  [/football/i, 'football'],
  [/baseball|softball/i, 'baseball'],
]

export function sportKind(sport: string): SportKind {
  return KINDS.find(([re]) => re.test(sport))?.[1] ?? 'other'
}

export function sportTeam(sport: string): SportTeam {
  if (/\b(girls|women'?s|lady)\b/i.test(sport)) return 'girls'
  if (/\b(boys|men'?s)\b/i.test(sport)) return 'boys'
  return 'everyone'
}
