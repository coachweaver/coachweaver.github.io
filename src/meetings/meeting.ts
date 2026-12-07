// Team meetings: a title, a day, a time, a room and an optional agenda. No segments, countdown
// or debrief. Officers and sponsors add them. The whole crew sees them. Viewers never do.

export type Meeting = {
  title: string
  date: string // YYYY-MM-DD
  startTime: string // HH:MM, 24-hour
  place: string
  agenda: string
  createdBy?: string
  note?: string // the sponsor's note from the last "Email the crew"
  lastSent?: { at?: { toDate(): Date }; count: number }
}

export type MeetingDraft = Pick<Meeting, 'title' | 'date' | 'startTime' | 'place' | 'agenda'>

// Meetings are usually after school in the sponsor's room. Each one can change.
export const MEETING_DEFAULTS = { title: 'Team meeting', startTime: '15:00', place: 'Coach Weaver’s room' } as const
export const AGENDA_MAX = 2000

export const blankMeeting = (): MeetingDraft => ({ ...MEETING_DEFAULTS, date: '', agenda: '' })

export function checkMeeting(d: MeetingDraft): string[] {
  const problems: string[] = []
  if (!d.title.trim()) problems.push('Give the meeting a title.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) problems.push('Pick the meeting date.')
  if (!/^[0-2]\d:[0-5]\d$/.test(d.startTime)) problems.push('Pick a start time.')
  if (!d.place.trim()) problems.push('Say where the meeting is.')
  if (d.agenda.length > AGENDA_MAX) problems.push(`Keep the agenda under ${AGENDA_MAX} characters.`)
  return problems
}

// The fields saved to Firestore, trimmed. createdBy and createdAt are added on create only.
export function meetingFields(d: MeetingDraft) {
  return {
    title: d.title.trim().slice(0, 100),
    date: d.date,
    startTime: d.startTime,
    place: d.place.trim().slice(0, 100),
    agenda: d.agenda.trim(),
  }
}
