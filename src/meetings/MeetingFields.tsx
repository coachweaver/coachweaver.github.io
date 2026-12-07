import { AGENDA_MAX, type MeetingDraft } from './meeting'

// The meeting form, used to create a meeting and to edit one.
export function MeetingFields({ d, set }: { d: MeetingDraft; set: (patch: Partial<MeetingDraft>) => void }) {
  return (
    <>
      <label className="field">
        <span className="field-label">Title</span>
        <input className="input" value={d.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} autoComplete="off" />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field-label">Date</span>
          <input className="input" type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">Start time</span>
          <input className="input" type="time" value={d.startTime} onChange={(e) => set({ startTime: e.target.value })} />
        </label>
      </div>
      <label className="field">
        <span className="field-label">Where</span>
        <input className="input" value={d.place} maxLength={100} onChange={(e) => set({ place: e.target.value })} autoComplete="off" />
      </label>
      <label className="field">
        <span className="field-label">Agenda (optional)</span>
        <textarea
          className="input textarea"
          value={d.agenda}
          maxLength={AGENDA_MAX}
          onChange={(e) => set({ agenda: e.target.value })}
          placeholder="One item per line"
        />
      </label>
    </>
  )
}
