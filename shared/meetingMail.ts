// The designed meeting email: the sponsor's "Email the crew" send and the 7 a.m. reminder.
// Pure, so the app can show the exact email as a preview and tests can check it.
// Gmail-safe on purpose: tables, inline styles, system fonts, two PNG images, no animation.
// Every value a person typed is escaped before it goes into the HTML.
import { daysBetween } from './milestones.js'
import { agendaLines, clockTime } from './meetings.js'
import { APP_URL } from './reminders.js'

// crew.png and lanes.png from public/email. The www host, because pitcrew.club redirects there.
export const EMAIL_ASSETS = 'https://www.pitcrew.club/email'
export const NOTE_MAX = 500
export const DEFAULT_SIGNATURE = 'Coach Weaver'

export type MeetingMailInput = {
  to: string
  firstName: string
  meeting: { title: string; date: string; startTime: string; place: string; agenda?: string }
  today: string // YYYY-MM-DD in school time
  kind: 'send' | 'reminder'
  note?: string
  signature?: string
  assets?: string // the image folder. The app's preview passes its own origin
}

export type MeetingMail = { to: string; subject: string; text: string; html: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const noon = (date: string) => new Date(`${date}T12:00:00Z`)
const fmt = (date: string, opts: Intl.DateTimeFormatOptions) => noon(date).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts })

// "today", "tomorrow", "Thursday" within the week, "Dec 18" further out.
export function dayWord(date: string, today: string): string {
  const days = daysBetween(today, date)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days > 1 && days < 7) return fmt(date, { weekday: 'long' })
  return fmt(date, { month: 'short', day: 'numeric' })
}

// A sponsor's shown-as name ("Coach Weaver"), else the first name from the roster, else the first
// word of the full name.
export function firstNameOf(p: { firstName?: string; shownAs?: string; displayName?: string; name?: string }): string {
  const shown = p.shownAs?.trim()
  if (shown) return shown
  const first = p.firstName?.trim()
  if (first) return first
  return (p.displayName || p.name || '').trim().split(/\s+/)[0] ?? ''
}

export function meetingMail(i: MeetingMailInput): MeetingMail {
  const m = i.meeting
  const assets = i.assets ?? EMAIL_ASSETS
  const time = /^\d\d:\d\d$/.test(m.startTime) ? clockTime(m.startTime) : m.startTime
  const when = i.kind === 'reminder' ? 'today' : dayWord(m.date, i.today)
  const title = m.title.trim() || 'Team meeting'
  const headline = `${title} ${when}`
  const subject = i.kind === 'reminder' ? `Today: ${title} at ${time}` : `${title} ${when} at ${time}`
  const longDate = fmt(m.date, { weekday: 'long', month: 'long', day: 'numeric' })
  const agenda = agendaLines(m.agenda)
  const note = (i.note ?? '').trim().slice(0, NOTE_MAX)
  const signature = (i.signature ?? '').trim() || DEFAULT_SIGNATURE
  const greeting = i.firstName.trim() ? `Sup ${i.firstName.trim()},` : 'Sup crew,'
  const preheader = `${when.charAt(0).toUpperCase()}${when.slice(1)} at ${time} in ${m.place}.`

  const text = [
    greeting,
    '',
    `${headline} at ${time}`,
    `${longDate}, ${m.place}`,
    '',
    ...(note ? [note, signature, ''] : []),
    ...(agenda.length ? ['Agenda', ...agenda.map((a, n) => `${n + 1}. ${a}`), ''] : []),
    `Open the app and sign in: ${APP_URL}`,
    '',
    "It's on your Google Calendar too. Tap Yes so we know you're coming.",
    '',
    `You're getting this because you're on the Pit Crew roster. Reply to reach ${signature}.`,
  ].join('\n')

  const td = 'font-size:16px;line-height:24px;'
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(headline)}</title></head>
<body style="margin:0;padding:0;background:#edf2f7;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#edf2f7;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Helvetica,Arial,sans-serif;color:#073383;">
  <tr><td style="background:#073383;padding:28px 0 36px 32px;">
    <img src="${assets}/crew.png" width="112" alt="CREW" style="display:block;width:112px;height:auto;border:0;">
    <div style="margin-top:4px;font-size:13px;line-height:16px;color:#b9ddff;">Pit Crew the Club</div>
    <div style="margin-top:36px;padding-right:32px;${td}color:#b9ddff;">${esc(greeting)}</div>
    <div style="margin-top:4px;padding-right:32px;font-size:24px;line-height:32px;font-weight:600;color:#ffffff;">${esc(headline)}</div>
    <div style="margin-top:12px;padding-right:32px;font-size:64px;line-height:64px;font-weight:900;font-style:italic;letter-spacing:-0.02em;color:#fdb03b;">${esc(time).replace(' ', '&nbsp;')}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;"><tr>
      <td style="padding-right:16px;${td}color:#ffffff;">${esc(longDate)}<br>${esc(m.place)}</td>
      <td align="right" width="120" style="vertical-align:bottom;"><img src="${assets}/lanes.png" width="120" height="40" alt="" style="display:block;width:120px;height:40px;border:0;"></td>
    </tr></table>
  </td></tr>${
    note
      ? `
  <tr><td style="padding:32px 32px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e6f0f7;border-radius:8px;">
      <tr><td style="padding:16px 20px;">
        <div style="${td}white-space:pre-line;">${esc(note)}</div>
        <div style="margin-top:8px;font-size:14px;line-height:20px;color:#3d5590;">${esc(signature)}</div>
      </td></tr>
    </table>
  </td></tr>`
      : ''
  }${
    agenda.length
      ? `
  <tr><td style="padding:32px 32px 0;">
    <div style="font-size:14px;line-height:20px;font-weight:600;color:#0073aa;">Agenda</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px;">${agenda
      .map(
        (a, n) =>
          `
      <tr><td style="width:24px;vertical-align:top;${td}color:#0073aa;">${n + 1}</td><td style="${td}${n < agenda.length - 1 ? 'padding-bottom:8px;' : ''}">${esc(a)}</td></tr>`,
      )
      .join('')}
    </table>
  </td></tr>`
      : ''
  }
  <tr><td style="padding:32px 32px 0;">
    <a href="${APP_URL}" style="display:inline-block;background:#073383;color:#ffffff;${td}font-weight:600;text-decoration:none;padding:12px 20px;border-radius:8px;">Click Here to Open the Fancy New Web App &amp; Sign In</a>
    <div style="margin-top:12px;font-size:14px;line-height:20px;color:#3d5590;">It's on your Google Calendar too. Tap Yes so we know you're coming.</div>
  </td></tr>
  <tr><td style="padding:32px;font-size:13px;line-height:20px;color:#3d5590;">You're getting this because you're on the Pit Crew roster. Reply to reach ${esc(signature)}.</td></tr>
</table>
</td></tr></table>
</body></html>`

  return { to: i.to, subject, text, html }
}
