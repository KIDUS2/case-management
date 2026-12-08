import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { t, getLang } from '../i18n.js'
import { OPTION_LISTS, ago } from '../ui.js'
import { askConfirm, askText, notify } from '../dialog.js'

const STATUS = { NEW: ['s-new', 'Waiting for a decision'], APPROVED: ['s-ref', 'Approved'], DECLINED: ['s-court', 'Declined'], DONE: ['s-ok', 'Help given'] }
const LEADERS = ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS']
const OFFICE = ['ADMIN', 'OFFICER']
const money = n => (n == null ? '' : Number(n).toLocaleString(getLang() === 'am' ? 'am-ET' : undefined) + ' ' + t('Birr'))

/** Church charity requests: a church asks the diocese (Hager Sebeket) for help. The kinds of request come from Settings. */
export default function Charity({ me }) {
  const [list, setList] = useState(null)
  const [churches, setChurches] = useState([])
  const [filter, setFilter] = useState('NEW')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const types = OPTION_LISTS.requestTypes || []
  const name = x => (getLang() === 'am' && x.labelAm ? x.labelAm : x.label)
  const typeOf = code => { const x = types.find(o => o.code === code); return x ? (x.icon || '🗂️') + ' ' + name(x) : code }
  const canAdd = ['ADMIN', 'OFFICER', 'RECEPTION', 'SUBCITY'].includes(me.role)

  const load = () => api('/charity').then(d => { setList(d); setErr('') }).catch(e => setErr(e.message))
  useEffect(() => { load(); api('/churches').then(setChurches).catch(() => {}) }, [])

  const shown = useMemo(() => (list || []).filter(r => filter === 'ALL' || r.status === filter), [list, filter])
  const counts = useMemo(() => { const c = { ALL: (list || []).length }; (list || []).forEach(r => { c[r.status] = (c[r.status] || 0) + 1 }); return c }, [list])

  const open = () => setForm({ church: '', requestType: (types.find(x => x.active) || {}).code || '', details: '', amount: '' })
  const submit = async e => {
    e.preventDefault(); setErr('')
    const ch = churches.find(c => c.name.trim().toLowerCase() === form.church.trim().toLowerCase())
    if (!ch) return setErr(t('Please choose the church from the list (start typing its name).'))
    setBusy(true)
    try {
      await api('/charity', { method: 'POST', body: { churchId: ch.id, requestType: form.requestType, details: form.details.trim(), amount: form.amount === '' ? null : Number(form.amount) } })
      setForm(null); setFilter('NEW'); load(); notify(t('The request was recorded.'), 'success')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const told = r => {
    if (r.notice === 'EMAIL_SENT') notify(t('Done. The church was told by email.'), 'success')
    else if (r.notice === 'NO_EMAIL') notify(t('Done. This church has no email address, so please tell them by phone. You can add the email in Churches.'), 'info')
    else if (r.notice === 'FAILED') notify(t('Done, but the email to the church could not be sent. Please tell them by phone.'), 'info')
  }
  const decide = async (r, approve) => {
    let note = ''
    if (!approve) { note = await askText(t('Why is this request declined?'), { title: t('Decline the request'), minLength: 3, confirmText: t('Decline') }); if (!note) return }
    else if (!(await askConfirm(t('Approve this request from {x}?', { x: r.churchName }), { title: t('Approve'), confirmText: t('Approve') }))) return
    try { told(await api(`/charity/${r.id}/decision`, { method: 'POST', body: { approve, note: note || null } })); load() } catch (x) { setErr(x.message) }
  }
  const given = async r => {
    if (!(await askConfirm(t('Mark the help as given to {x}?', { x: r.churchName }), { title: t('Help given'), confirmText: t('Yes, it was given') }))) return
    try { told(await api(`/charity/${r.id}/given`, { method: 'POST' })); load() } catch (x) { setErr(x.message) }
  }

  return (
    <>
      <div className="head">
        <div><h1>🤝 {t('Charity requests')}</h1><p className="muted">{t('Churches ask the diocese for help here. Leaders approve or decline, and the office marks when the help is given.')}</p></div>
        {canAdd && !form && <button className="btn" onClick={open}>➕ {t('New request')}</button>}
      </div>
      {err && <div className="err">{err}</div>}

      {form && (
        <form className="card" onSubmit={submit}>
          <h2>{t('New charity request')}</h2>
          <div className="grid">
            <div><label>{t('Church')} <span className="req">*</span></label>
              <input list="charity-churches" value={form.church} onChange={e => setForm({ ...form, church: e.target.value })} placeholder={t('Start typing…')} required autoFocus />
              <datalist id="charity-churches">{churches.map(c => <option key={c.id} value={c.name} />)}</datalist></div>
            <div><label>{t('Kind of request')} <span className="req">*</span></label>
              <select value={form.requestType} onChange={e => setForm({ ...form, requestType: e.target.value })} required>
                {types.filter(x => x.active).map(x => <option key={x.code} value={x.code}>{(x.icon || '') + ' ' + name(x)}</option>)}
              </select></div>
            <div><label>{t('Amount asked (Birr), if any')}</label>
              <input type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} inputMode="decimal" /></div>
          </div>
          <label>{t('What does the church need, and why?')} <span className="req">*</span></label>
          <textarea rows={4} maxLength={4000} value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} required />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Save request')}</button>
            <button type="button" className="btn ghost" onClick={() => { setForm(null); setErr('') }}>{t('Cancel')}</button>
          </div>
        </form>
      )}

      <div className="chips" style={{ margin: '14px 0' }}>
        {[['NEW', 'Waiting for a decision'], ['APPROVED', 'Approved'], ['DONE', 'Help given'], ['DECLINED', 'Declined'], ['ALL', 'All']].map(([k, l]) => (
          <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{t(l)} · {counts[k] || 0}</button>
        ))}
      </div>

      {list === null ? <p className="muted">{t('Loading…')}</p> : shown.length === 0 ? <div className="card"><p className="muted">{t('No requests here.')}</p></div> : (
        <div className="list">
          {shown.map(r => {
            const [cls, label] = STATUS[r.status] || ['', r.status]
            return (
              <article className="card" key={r.id}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                  <div><b>⛪ {r.churchName}</b>{r.subCity ? <small className="muted"> · {r.subCity}</small> : null}<br /><small className="muted">{r.code} · {typeOf(r.requestType)} · {ago(r.createdAt)}</small></div>
                  <span className={'badge ' + cls}>{t(label)}</span>
                </div>
                <p style={{ margin: '10px 0 4px', whiteSpace: 'pre-wrap' }}>{r.details}</p>
                {r.amount != null && <p style={{ margin: '4px 0' }}><b>{money(r.amount)}</b></p>}
                {r.decisionNote && <p className="muted" style={{ margin: '4px 0' }}>💬 {r.decisionNote}</p>}
                <div className="row" style={{ marginTop: 10 }}>
                  {r.status === 'NEW' && LEADERS.includes(me.role) && <>
                    <button className="btn sm" onClick={() => decide(r, true)}>✅ {t('Approve')}</button>
                    <button className="btn ghost sm" onClick={() => decide(r, false)}>✖ {t('Decline')}</button></>}
                  {r.status === 'APPROVED' && OFFICE.includes(me.role) && <button className="btn sm" onClick={() => given(r)}>🤝 {t('Mark help as given')}</button>}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
