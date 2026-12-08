// The three kinds of crew feedback, shared by the send sheet and the sponsor list.
export type FeedbackKind = 'bug' | 'idea' | 'feedback'
export const FEEDBACK_KINDS: { key: FeedbackKind; label: string; tone: string; hint: string }[] = [
  { key: 'bug', label: 'Bug', tone: 'tn-pink', hint: 'What happened, and what did you expect? Say which screen it was on.' },
  { key: 'idea', label: 'Idea', tone: 'tn-green', hint: 'What would you add or change, and how would it help the crew?' },
  { key: 'feedback', label: 'Feedback', tone: 'tn-indigo', hint: 'What works, what’s confusing, what you’d tell the sponsors.' },
]
export const FEEDBACK_MAX = 2000
export const kindInfo = (k: string) => FEEDBACK_KINDS.find((x) => x.key === k) ?? FEEDBACK_KINDS[2]
