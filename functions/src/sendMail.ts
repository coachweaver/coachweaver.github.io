// Sends each email the 7 a.m. jobs write to `mail`, from the club's Gmail account.
// This replaces the Trigger Email extension, which Firebase shuts down on March 31, 2027.
// Gmail sign-in uses OAuth (a client ID, client secret and refresh token for the club
// account, all in Secret Manager), because the school doesn't allow app passwords.
import { FieldValue, getFirestore, type DocumentReference } from 'firebase-admin/firestore'
import nodemailer from 'nodemailer'

export const CLUB_MAILBOX = 'pitcrew' // the club account is pitcrew@ the school domain

export type MailDoc = { to?: unknown; replyTo?: unknown; message?: { subject?: unknown; text?: unknown; html?: unknown }; delivery?: unknown }
export type Outgoing = { to: string; subject: string; text: string; html?: string; replyTo?: string }
export type Sender = (from: string, mail: Outgoing) => Promise<string> // returns the message id

// Checks a mail document. Only one recipient, and only at the school, so a mistake can
// never email someone outside the school.
// A reply-to address, when there is one, follows the same rule.
const ONE_ADDRESS = /^[^\s@,;<>]+@[^\s@,;<>]+$/
export function readMail(doc: MailDoc, schoolDomain: string): Outgoing | string {
  const to = typeof doc.to === 'string' ? doc.to.trim().toLowerCase() : ''
  if (!ONE_ADDRESS.test(to)) return 'The recipient is missing or is not one address.'
  if (to.split('@')[1] !== schoolDomain.toLowerCase()) return 'The recipient is outside the school domain.'
  let replyTo: string | undefined
  if (doc.replyTo !== undefined && doc.replyTo !== null && doc.replyTo !== '') {
    replyTo = typeof doc.replyTo === 'string' ? doc.replyTo.trim().toLowerCase() : ''
    if (!ONE_ADDRESS.test(replyTo) || replyTo.split('@')[1] !== schoolDomain.toLowerCase()) return 'The reply-to address is not one school address.'
  }
  const m = doc.message ?? {}
  if (typeof m.subject !== 'string' || !m.subject.trim()) return 'The subject is missing.'
  if (typeof m.text !== 'string' || !m.text.trim()) return 'The text is missing.'
  return { to, subject: m.subject, text: m.text, html: typeof m.html === 'string' ? m.html : undefined, ...(replyTo ? { replyTo } : {}) }
}

export function gmailSender(creds: { user: string; clientId: string; clientSecret: string; refreshToken: string }): Sender {
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { type: 'OAuth2', user: creds.user, clientId: creds.clientId, clientSecret: creds.clientSecret, refreshToken: creds.refreshToken },
  })
  return async (from, mail) => (await transport.sendMail({ from, ...mail })).messageId
}

// On the emulators nothing is really sent. The email is logged instead.
export function loggingSender(log: (msg: string) => void = console.log): Sender {
  return async (from, mail) => {
    log(`[mail] from ${from} to ${mail.to}: ${mail.subject}`)
    return 'emulator'
  }
}

// Sends one mail document once and records the result on it as `delivery`.
export async function deliver(ref: DocumentReference, sender: Sender, schoolDomain: string): Promise<'sent' | 'error' | 'skipped'> {
  // Claim it first, so a repeated trigger can't send the same email twice.
  const doc = await getFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const data = snap.data() as MailDoc | undefined
    if (!data || data.delivery) return null
    tx.update(ref, { delivery: { state: 'sending', startedAt: FieldValue.serverTimestamp() } })
    return data
  })
  if (!doc) return 'skipped'

  const mail = readMail(doc, schoolDomain)
  if (typeof mail === 'string') {
    await ref.update({ delivery: { state: 'error', error: mail, endedAt: FieldValue.serverTimestamp() } })
    return 'error'
  }
  try {
    const messageId = await sender(`Pit Crew <${CLUB_MAILBOX}@${schoolDomain}>`, mail)
    await ref.update({ delivery: { state: 'sent', messageId, endedAt: FieldValue.serverTimestamp() } })
    return 'sent'
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    await ref.update({ delivery: { state: 'error', error: error.slice(0, 500), endedAt: FieldValue.serverTimestamp() } })
    console.error('sendMail failed', ref.id, error)
    return 'error'
  }
}
