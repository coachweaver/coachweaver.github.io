// Status words in sentence case, always with the word (never colour alone).
const LABELS: Record<string, [string, string]> = {
  Planning: ['Planning', 'neutral'],
  Ready: ['Ready', 'good'],
  Locked: ['Locked', 'neutral'],
  Done: ['Done', 'neutral'],
  notReady: ['Not ready', 'neutral'],
  ready: ['Ready', 'good'],
  locked: ['Locked', 'neutral'],
  upcoming: ['Upcoming', 'neutral'],
  due: ['Due', 'warn'],
  behind: ['Behind', 'bad'],
  done: ['Done', 'good'],
  notAsked: ['Not asked', 'neutral'],
  asked: ['Asked', 'warn'],
  confirmed: ['Confirmed', 'good'],
}

export function StatusChip({ status }: { status: string }) {
  const [label, tone] = LABELS[status] ?? [status, 'neutral']
  return <span className={`status status-${tone}`}>{label}</span>
}
