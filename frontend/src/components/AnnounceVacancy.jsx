import { useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'

/** The words for a notice about the open places of one church. The person writing it can change everything before it goes out. */
export const vacancyText = c => ({
  title: t('Open positions: {c}', { c: c.church }),
  body: c.seats.filter(s => s.vacant > 0).map(s => s.position + ': ' + t('{n} open', { n: s.vacant })).join('\n')
    + (c.subCity ? '\n' + t('Sub-city: {x}', { x: c.subCity }) : ''),
})

/** Puts the open places of a church on the public home page, and can also text them to typed phone numbers. */
export default function AnnounceVacancy({ church, onDone, onCancel }) {
  const [f, setF] = useState({ ...vacancyText(church), closesOn: '', sms: false, numbers: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const today = new Date().toISOString().slice(0, 10)
  const go = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      await api('/notices', { method: 'POST', body: { kind: 'VACANCY', title: f.title, body: f.body, closesOn: f.closesOn || null } })
      let extra = ''
      if (f.sms && f.numbers.trim()) {
        const r = await api('/bulk-sms', { method: 'POST', body: { numbers: f.numbers, text: f.title + '\n' + f.body } })
        extra = r.onlyLogged ? t('Texts were recorded but not sent: the provider is not switched on yet.') : t('{n} texts sent.', { n: r.sent })
      }
      onDone(t('It is on the public home page.') + ' ' + extra)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="card" onSubmit={go}>
      <h2>{t('Announce the open places')}</h2>
      {err && <div className="err">{err}</div>}
      <label>{t('Title')}</label>
      <input value={f.title} maxLength={200} onChange={e => setF({ ...f, title: e.target.value })} required />
      <label>{t('Text')}</label>
      <textarea rows={5} value={f.body} maxLength={5000} onChange={e => setF({ ...f, body: e.target.value })} required />
      <label>{t('Apply by (optional)')}</label>
      <input type="date" value={f.closesOn} min={today} onChange={e => setF({ ...f, closesOn: e.target.value })} />
      <label className="check"><input type="checkbox" checked={f.sms} onChange={e => setF({ ...f, sms: e.target.checked })} /> {t('Also send it as a text message')}</label>
      {f.sms && <><textarea rows={4} value={f.numbers} onChange={e => setF({ ...f, numbers: e.target.value })} placeholder={t('Phone numbers, one per line')} />
        <small className="hint">{t('The title and text above are sent as one message. Numbers start with 09 or 07.')}</small></>}
      <div className="iact" style={{ marginTop: 12 }}>
        <button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Put on the home page')}</button>
        <button type="button" className="btn ghost" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </form>
  )
}
