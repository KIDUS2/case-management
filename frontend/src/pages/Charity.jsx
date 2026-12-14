import { useEffect, useMemo, useState } from 'react'
import { api, upload, downloadPath } from '../api.js'
import { t, getLang } from '../i18n.js'
import { OPTION_LISTS, ago, fmtSize } from '../ui.js'
import Select from '../components/Select.jsx'
import { previewFile, kindOf } from '../preview.js'
import { askConfirm, askText, notify } from '../dialog.js'

const STATUS = { NEW: ['s-new', 'Waiting for a decision'], APPROVED: ['s-ref', 'Approved'], DECLINED: ['s-court', 'Declined'], DONE: ['s-ok', 'Help given'] }
const LEADERS = ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS']
const WHO = [['CHURCH', 'A church'], ['DIOCESE', 'Another diocese'], ['ORGANISATION', 'An organisation'], ['PERSON', 'A person']]
const FORMS = [['MONEY', 'Money'], ['IN_KIND', 'Goods (in kind)'], ['BOTH', 'Money and goods']]
const OFFICE = ['ADMIN', 'OFFICER', 'SERA_ASKIYAJIE', 'PAPAS']
const money = n => (n == null ? '' : Number(n).toLocaleString(getLang() === 'am' ? 'am-ET' : undefined) + ' ' + t('Birr'))

/** Church charity requests: a church asks the diocese (Hager Sebeket) for help. The kinds of request come from Settings. */
export default function Charity({ me }) {
  const [list, setList] = useState(null)
  const [churches, setChurches] = useState([])
  const [filter, setFilter] = useState('NEW')
  const [form, setForm] = useState(null)
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [review, setReview] = useState(null)   // { id, opened:{fileId:true}, read:false } while a leader checks a request before approving
  const types = OPTION_LISTS.requestTypes || []
  const name = x => (getLang() === 'am' && x.labelAm ? x.labelAm : x.label)
  const typeOf = code => { const x = types.find(o => o.code === code); return x ? (x.icon || '') + ' ' + name(x) : code }
  const canAdd = ['ADMIN', 'OFFICER', 'RECEPTION', 'SUBCITY', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role)

  const load = () => api('/charity').then(d => { setList(d); setErr('') }).catch(e => setErr(e.message))
  useEffect(() => { load(); api('/churches').then(setChurches).catch(() => {}) }, [])

  const shown = useMemo(() => (list || []).filter(r => filter === 'ALL' || r.status === filter), [list, filter])
  const counts = useMemo(() => { const c = { ALL: (list || []).length }; (list || []).forEach(r => { c[r.status] = (c[r.status] || 0) + 1 }); return c }, [list])

  const open = () => { setPicked([]); setForm({ who: 'CHURCH', church: '', name: '', phone: '', email: '', helpForm: 'MONEY', items: '', requestType: (types.find(x => x.active) || {}).code || '', details: '', amount: '' }) }
  const submit = async e => {
    e.preventDefault(); setErr('')
    const ch = form.who === 'CHURCH' ? churches.find(c => c.name.trim().toLowerCase() === form.church.trim().toLowerCase()) : null
    if (form.who === 'CHURCH' && !ch) return setErr(t('Please choose the church from the list (start typing its name).'))
    if (form.who !== 'CHURCH' && !form.name.trim()) return setErr(t('Please write the name of who is asking.'))
    if (form.helpForm !== 'MONEY' && !form.items.trim()) return setErr(t('Please list the goods that are needed and how many.'))
    setBusy(true)
    try {
      const made = await api('/charity', { method: 'POST', body: { requesterType: form.who, churchId: ch ? ch.id : null, requesterName: form.who === 'CHURCH' ? null : form.name.trim(),
        requesterPhone: form.phone.trim() || null, requesterEmail: form.email.trim() || null, requestType: form.requestType, helpForm: form.helpForm,
        details: form.details.trim(), items: form.helpForm === 'MONEY' ? null : form.items.trim(), amount: form.helpForm === 'IN_KIND' || form.amount === '' ? null : Number(form.amount) } })
      const failed = []
      for (const f of picked) { try { await upload(`/charity/${made.id}/files`, f) } catch (x) { failed.push(f.name + ': ' + x.message) } }
      if (failed.length) setErr(t('The request was recorded, but these files were not saved: {f}', { f: failed.join(' · ') }))
      setForm(null); setFilter('NEW'); load(); notify(t('The request was recorded.'), 'success')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const told = r => {
    if (r.notice === 'EMAIL_SENT') notify(t('Done. The church was told by email.'), 'success')
    else if (r.notice === 'NO_EMAIL') notify(t('Done. This church has no email address, so please tell them by phone. You can add the email in Churches.'), 'info')
    else if (r.notice === 'FAILED') notify(t('Done, but the email to the church could not be sent. Please tell them by phone.'), 'info')
  }
  const openDoc = async (r, f, how) => {
    try {
      if (how === 'preview') await previewFile('/charity/files/' + f.id, f.originalName, f.size)
      else await downloadPath('/charity/files/' + f.id, f.originalName)
      setReview(v => (v && v.id === r.id ? { ...v, opened: { ...v.opened, [f.id]: true } } : v))
    } catch (x) { setErr(x.message) }
  }
  const confirmReview = async r => {
    try { await api(`/charity/${r.id}/reviewed`, { method: 'POST' }); await decide(r, true); setReview(null) } catch (x) { setErr(x.message) }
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
        <div><h1>{t('Charity requests')}</h1><p className="muted">{t('Churches ask the diocese for help here. Leaders approve or decline, and the office marks when the help is given.')}</p></div>
        {canAdd && !form && <button className="btn" onClick={open}>{t('New request')}</button>}
      </div>
      {err && <div className="err">{err}</div>}

      {form && (
        <form className="card" onSubmit={submit}>
          <h2>{t('New charity request')}</h2>
          <div className="grid">
            <div><label>{t('Who is asking?')} <span className="req">*</span></label>
              <Select block value={form.who} onChange={v => setForm({ ...form, who: v })} options={WHO.map(([v, l]) => ({ value: v, label: t(l) }))} /></div>
            {form.who === 'CHURCH'
              ? <div><label>{t('Church')} <span className="req">*</span></label>
                  <input list="charity-churches" value={form.church} onChange={e => setForm({ ...form, church: e.target.value })} placeholder={t('Start typing…')} required autoFocus />
                  <datalist id="charity-churches">{churches.map(c => <option key={c.id} value={c.name} />)}</datalist></div>
              : <div><label>{form.who === 'PERSON' ? t('Full name') : form.who === 'DIOCESE' ? t('Name of the diocese') : t('Name of the organisation')} <span className="req">*</span></label>
                  <input value={form.name} maxLength={160} onChange={e => setForm({ ...form, name: e.target.value })} required autoFocus /></div>}
            <div><label>{t('Phone')}</label><input value={form.phone} maxLength={40} inputMode="tel" onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
            <div><label>{t('Email')}</label><input type="email" value={form.email} maxLength={160} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            <div><label>{t('Kind of request')} <span className="req">*</span></label>
              <Select block value={form.requestType} onChange={v => setForm({ ...form, requestType: v })} options={types.filter(x => x.active).map(x => ({ value: x.code, label: name(x) }))} /></div>
            <div><label>{t('Form of help')} <span className="req">*</span></label>
              <Select block value={form.helpForm} onChange={v => setForm({ ...form, helpForm: v })} options={FORMS.map(([v, l]) => ({ value: v, label: t(l) }))} /></div>
            {form.helpForm !== 'IN_KIND' && <div><label>{t('Amount asked (Birr), if any')}</label>
              <input type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} inputMode="decimal" /></div>}
          </div>
          {form.helpForm !== 'MONEY' && <><label>{t('Goods needed and how many')} <span className="req">*</span></label>
            <textarea rows={3} maxLength={4000} value={form.items} placeholder={t('For example: 50 sacks of flour, 20 blankets')} onChange={e => setForm({ ...form, items: e.target.value })} required /></>}
          <label>{t('What is needed, and why?')} <span className="req">*</span></label>
          <textarea rows={4} maxLength={4000} value={form.details} onChange={e => setForm({ ...form, details: e.target.value })} required />
          <label>{t('Documents')}</label>
          {picked.map((f, k) => <div className="row" key={k} style={{ gap: 8, margin: '4px 0' }}><span className="grow">{f.name} <small className="muted">{fmtSize(f.size)}</small></span>
            <button type="button" className="btn ghost sm" onClick={() => setPicked(l => l.filter((_, i) => i !== k))}>{t('Remove')}</button></div>)}
          <label className="drop">{t('Add the request letter or other documents (PDF, image, Word, Excel)')}
            <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={e => { const f = [...e.target.files]; e.target.value = ''; setPicked(l => [...l, ...f]) }} /></label>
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
                  <div><b>{r.churchName}</b>{r.subCity ? <small className="muted"> · {r.subCity}</small> : null}{r.requesterType && r.requesterType !== 'CHURCH' ? <small className="muted"> · {t((WHO.find(w => w[0] === r.requesterType) || [0, r.requesterType])[1])}</small> : null}<br /><small className="muted">{r.code} · {typeOf(r.requestType)} · {ago(r.createdAt)}</small></div>
                  <span className={'badge ' + cls}>{t(label)}</span>
                </div>
                <p style={{ margin: '10px 0 4px', whiteSpace: 'pre-wrap' }}>{r.details}</p>
                {(r.requesterPhone || r.requesterEmail) && <p className="muted" style={{ margin: '4px 0' }}>{[r.requesterPhone, r.requesterEmail].filter(Boolean).join(' · ')}</p>}
                {r.items && <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}><b>{t('Goods')}:</b> {r.items}</p>}
                {r.amount != null && <p style={{ margin: '4px 0' }}><b>{money(r.amount)}</b></p>}
                {r.files?.length > 0 && <div style={{ margin: '6px 0' }}>{r.files.map(f => (
                  <div className="row" key={f.id} style={{ gap: 8 }}><span className="grow">{f.originalName} <small className="muted">{fmtSize(f.size)}</small></span>
                    {kindOf(f.originalName) !== 'none' && <button className="btn ghost sm" onClick={() => previewFile('/charity/files/' + f.id, f.originalName, f.size)}>{t('Preview')}</button>}
                    <button className="btn ghost sm" onClick={() => downloadPath('/charity/files/' + f.id, f.originalName).catch(x => setErr(x.message))}>{t('Download')}</button></div>))}</div>}
                {r.decisionNote && <p className="muted" style={{ margin: '4px 0' }}>{r.decisionNote}</p>}
                {review?.id === r.id && r.status === 'NEW' && (() => {
                  const fl = r.files || []
                  const left = fl.filter(f => !review.opened[f.id]).length
                  const ready = left === 0 && review.read
                  return (
                    <div className="card" style={{ marginTop: 10, borderLeft: '4px solid var(--pri)' }}>
                      <b>{t('Before you approve')}</b>
                      <p className="muted" style={{ margin: '4px 0 8px' }}>{t('Read the details above and open every attached document. Approval stays locked until you have.')}</p>
                      {fl.length === 0 && <p className="muted">{t('No documents are attached to this request.')}</p>}
                      {fl.map(f => (
                        <div className="row" key={f.id} style={{ gap: 8 }}>
                          <span className="grow">{review.opened[f.id] ? '✓ ' : '○ '}{f.originalName} <small className="muted">{fmtSize(f.size)}</small></span>
                          {kindOf(f.originalName) !== 'none' && <button className="btn ghost sm" onClick={() => openDoc(r, f, 'preview')}>{t('Preview')}</button>}
                          <button className="btn ghost sm" onClick={() => openDoc(r, f, 'download')}>{t('Download')}</button>
                        </div>))}
                      {left > 0 && <p className="muted" style={{ margin: '6px 0' }}>{t('{n} document(s) not opened yet.', { n: left })}</p>}
                      <label className="xf-self"><input type="checkbox" checked={review.read} onChange={e => setReview({ ...review, read: e.target.checked })} /> {t('I have read the details of this request and checked its documents.')}</label>
                      <div className="row" style={{ marginTop: 8 }}><button className="btn sm" disabled={!ready} onClick={() => confirmReview(r)}>{t('Approve')}</button></div>
                    </div>
                  )
                })()}
                <div className="row" style={{ marginTop: 10 }}>
                  {r.status === 'NEW' && LEADERS.includes(me.role) && <>
                    <button className="btn sm" onClick={() => setReview(review?.id === r.id ? null : { id: r.id, opened: {}, read: false })}>{review?.id === r.id ? t('Close the check') : t('Check details and approve')}</button>
                    <button className="btn ghost sm" onClick={() => decide(r, false)}>{t('Decline')}</button></>}
                  {r.status === 'APPROVED' && OFFICE.includes(me.role) && <button className="btn sm" onClick={() => given(r)}>{t('Mark help as given')}</button>}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
