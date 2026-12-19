import { useEffect, useState } from 'react'
import DateInput from './DateInput.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askConfirm } from '../dialog.js'

/** The words for a notice about the open places of one church. The person writing it can change everything before it goes out. */
export const vacancyText = c => ({
  title: t('Open positions: {c}', { c: c.church }),
  body: c.seats.filter(s => s.vacant > 0).map(s => s.position + ': ' + t('{n} open', { n: s.vacant })).join('\n')
    + (c.subCity ? '\n' + t('Sub-city: {x}', { x: c.subCity }) : ''),
})

/** Words for a church from a template: {church}, {sub_city} and {positions} are filled in. Without a church they stay for the writer to fill in. */
export const fillTemplate = (tpl, c) => {
  const f = x => (c ? x.replaceAll('{church}', c.church).replaceAll('{sub_city}', c.subCity || '').replaceAll('{positions}', c.seats.filter(s => s.vacant > 0).map(s => '• ' + s.position + ': ' + t('{n} open', { n: s.vacant })).join('\n')) : x).replace(' ()', '')
  return { title: f(tpl.title), body: f(tpl.body) }
}

/** Choose ready-made words, or keep the words being written as a new template. */
export function TemplateBox({ church, title, body, onPick, needChurch }) {
  const [list, setList] = useState([])
  const [sel, setSel] = useState('')
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const load = () => api('/notices/templates').then(setList).catch(() => {})
  useEffect(() => { load() }, [])
  const pick = id => { setSel(id); const tp = list.find(x => String(x.id) === id); if (tp) onPick(fillTemplate(tp, church)) }
  // a template picked before the church was chosen is filled in again when the church is chosen
  useEffect(() => { if (sel && church) { const tp = list.find(x => String(x.id) === sel); if (tp) onPick(fillTemplate(tp, church)) } }, [church]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setErr('')
    try { await api('/notices/templates', { method: 'POST', body: { name, title, body } }); setName(''); setSaving(false); load() } catch (x) { setErr(x.message) }
  }
  const remove = async () => {
    const tp = list.find(x => String(x.id) === sel); if (!tp) return
    if (!(await askConfirm(t('Remove the template “{f}”?', { f: tp.name }), { title: t('Remove this template?'), confirmText: t('Remove'), danger: true }))) return
    try { await api('/notices/templates/' + sel, { method: 'DELETE' }); setSel(''); load() } catch (x) { setErr(x.message) }
  }
  return (
    <div style={{ marginBottom: 8 }}>
      <label>{t('Start from a template (optional)')}</label>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <select value={sel} disabled={needChurch && !church} onChange={e => pick(e.target.value)} style={{ flex: 1 }}>
          <option value="">{t('Choose a template…')}</option>
          {list.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        {sel && <button type="button" className="btn ghost sm" onClick={remove}>{t('Remove')}</button>}
        {!saving && <button type="button" className="btn ghost sm" disabled={!title.trim() || !body.trim()} onClick={() => setSaving(true)}>{t('Save these words as a template')}</button>}
      </div>
      {saving && <div className="row" style={{ gap: 8, marginTop: 6 }}>
        <input value={name} maxLength={80} placeholder={t('Name of the template')} onChange={e => setName(e.target.value)} style={{ flex: 1 }} />
        <button type="button" className="btn sm" disabled={!name.trim()} onClick={save}>{t('Save')}</button>
        <button type="button" className="btn ghost sm" onClick={() => setSaving(false)}>{t('Cancel')}</button></div>}
      {err && <small style={{ color: 'var(--danger, #b23a2a)' }}>{err}</small>}
      {needChurch && !church && <small className="hint" style={{ color: 'var(--danger, #b23a2a)' }}>{t('Choose the church first, so the church, sub-city and positions are filled in for you.')}</small>}
      <small className="hint">{t('In a template, {church}, {sub_city} and {positions} are replaced by the church you choose.')}</small>
    </div>
  )
}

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
      <TemplateBox church={church} title={f.title} body={f.body} onPick={x => setF({ ...f, ...x })} />
      <label>{t('Title')}</label>
      <input value={f.title} maxLength={200} onChange={e => setF({ ...f, title: e.target.value })} required />
      <label>{t('Text')}</label>
      <textarea rows={5} value={f.body} maxLength={5000} onChange={e => setF({ ...f, body: e.target.value })} required />
      <label>{t('Apply by (optional)')}</label>
      <DateInput value={f.closesOn} min={today} onChange={e => setF({ ...f, closesOn: e.target.value })} />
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
