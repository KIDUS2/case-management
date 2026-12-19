import { useEffect, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ago } from '../ui.js'
import { askConfirm } from '../dialog.js'
import { vacancyText, TemplateBox } from '../components/AnnounceVacancy.jsx'

const EMPTY = { id: null, kind: 'NOTICE', title: '', body: '', closesOn: '', church: null }

/** Public Relations writes the notices and open positions that appear on the public home page. */
export default function Notices() {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const [places, setPlaces] = useState([])   // churches with open places, to fill a vacancy notice from
  useEffect(() => { api('/vacancies').then(d => setPlaces((d.churches || []).filter(c => c.vacant > 0))).catch(() => {}) }, [])
  const load = () => api('/notices').then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  const save = async e => {
    e.preventDefault(); setErr(''); setOk('')
    const left = (form.title + ' ' + form.body).match(/\{[a-z_]+\}/gi)
    if (left) { setErr(t('Replace {x} with the real words before you publish.', { x: [...new Set(left)].join(' ') })); return }
    setBusy(true)
    try {
      const body = { kind: form.kind, title: form.title, body: form.body, closesOn: form.closesOn || null }
      if (form.id) await api('/notices/' + form.id, { method: 'PUT', body }); else await api('/notices', { method: 'POST', body })
      setForm(null); setOk(t('Saved. It is now on the public home page.')); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const remove = async n => {
    if (!(await askConfirm(t('Remove “{f}” from the home page?', { f: n.title }), { title: 'Remove this notice?', confirmText: 'Remove', danger: true }))) return
    try { await api('/notices/' + n.id, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) }
  }
  const today = new Date().toISOString().slice(0, 10)

  return (
    <>
      <div className="head"><div><h1>{t('Public notices')}</h1>
        <p className="muted">{t('Notices and open positions shown on the public home page, where anyone can read them without signing in.')}</p></div>
        <button className="btn" onClick={() => { setForm({ ...EMPTY }); setErr(''); setOk('') }}>{t('Write a notice')}</button></div>
      {err && <div className="err">{err}</div>}
      {ok && <div className="ok">{ok}</div>}
      {form && (
        <form className="card" onSubmit={save}>
          <h2>{form.id ? t('Change the notice') : t('Write a notice')}</h2>
          <label>{t('Kind')}</label>
          <select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>
            <option value="NOTICE">{t('Announcement')}</option><option value="VACANCY">{t('Open position')}</option>
          </select>
          {form.kind === 'VACANCY' && !form.id && places.length > 0 && <>
            <label>{t('Church with open places')} <span className="req"> *</span></label>
            <select value={form.church ? String(form.church.churchId) : ''} onChange={e => { const c = places.find(x => String(x.churchId) === e.target.value); if (c) setForm({ ...form, ...vacancyText(c), church: c }) }}>
              <option value="">{t('Choose a church…')}</option>
              {places.map(c => <option key={c.churchId} value={c.churchId}>{c.church} · {t('{n} open', { n: c.vacant })}</option>)}
            </select></>}
          {form.kind === 'VACANCY' && !form.id && places.length === 0 && <p className="muted">{t('No church has an open place yet. Set what each church needs in HR → Open places first.')}</p>}
          <TemplateBox needChurch={form.kind === 'VACANCY' && !form.id} church={form.church} title={form.title} body={form.body} onPick={x => setForm({ ...form, ...x })} />
          <label>{t('Title')}</label>
          <input value={form.title} maxLength={200} onChange={e => setForm({ ...form, title: e.target.value })} required />
          <label>{t('Text')}</label>
          <textarea rows={6} value={form.body} maxLength={5000} onChange={e => setForm({ ...form, body: e.target.value })} required />
          <label>{form.kind === 'VACANCY' ? t('Apply by (optional)') : t('Show until (optional)')}</label>
          <DateInput value={form.closesOn || ''} min={today} onChange={e => setForm({ ...form, closesOn: e.target.value })} />
          <small className="hint">{t('After this date the notice disappears from the home page. Leave it empty to keep it until you remove it.')}</small>
          <div className="iact" style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Put on the home page')}</button>
            <button type="button" className="btn ghost" onClick={() => setForm(null)}>{t('Cancel')}</button>
          </div>
        </form>
      )}
      <div className="card">
        {list === null ? <p className="muted">{t('Loading…')}</p> : list.length === 0 ? <p className="muted">{t('No notices yet. Press “Write a notice”.')}</p> : list.map(n => {
          const over = n.closesOn && n.closesOn < today
          return (
            <div key={n.id} className="row" style={{ justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--line)', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b>{n.kind === 'VACANCY' ? t('Open position') + ': ' : ''}{n.title}</b> {over && <span className="badge s-court">{t('Ended')}</span>}
                <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{n.body}</small>
                <small className="muted">{n.closesOn ? t('Until') + ' ' + n.closesOn + ' · ' : ''}{n.createdBy} · {ago(n.createdAt)}</small>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn ghost sm" onClick={() => { setForm({ id: n.id, kind: n.kind, title: n.title, body: n.body, closesOn: n.closesOn || '' }); setErr(''); setOk('') }}>{t('Change')}</button>
                <button className="btn ghost sm" onClick={() => remove(n)}>{t('Remove')}</button>
              </div>
            </div>)
        })}
      </div>
    </>
  )
}
