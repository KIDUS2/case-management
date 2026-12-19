import { useEffect, useMemo, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import { api, upload, downloadPath } from '../api.js'
import { t, getLang } from '../i18n.js'
import { OPTION_LISTS, ago, fmtSize, fmtDate } from '../ui.js'
import Select from '../components/Select.jsx'
import { previewFile, kindOf } from '../preview.js'
import { askConfirm, askText, notify } from '../dialog.js'

const STATUS = { NEW: ['s-new', 'Waiting for a decision'], APPROVED: ['s-ref', 'Approved'], DECLINED: ['s-court', 'Declined'], DONE: ['s-ok', 'Help given'] }
const LEADERS = ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS']
const WHO = [['CHURCH', 'A church'], ['DIOCESE', 'Another diocese'], ['ORGANISATION', 'An organisation'], ['PERSON', 'A person']]
const FORMS = [['MONEY', 'Money'], ['IN_KIND', 'Goods (in kind)'], ['BOTH', 'Money and goods']]
const OFFICE = ['ADMIN', 'OFFICER', 'SERA_ASKIYAJIE', 'PAPAS']
const money = n => (n == null ? '' : Number(n).toLocaleString(getLang() === 'am' ? 'am-ET' : undefined) + ' ' + t('Birr'))

/** Where a request is in the process: registered, checked by a leader, decided, help given. */
function Steps({ r }) {
  const approved = r.status === 'APPROVED' || r.status === 'DONE'
  const steps = [
    { on: true, label: t('Registered'), by: r.requestedBy, at: r.createdAt },
    { on: !!r.reviewedBy, label: t('Details checked'), by: r.reviewedBy },
    { on: r.status !== 'NEW', label: r.status === 'DECLINED' ? t('Declined') : t('Approved'), by: r.decidedBy, at: r.decidedAt },
    ...(r.status === 'DECLINED' ? [] : [{ on: r.status === 'DONE', label: t('Help given'), at: r.doneAt }]),
  ]
  return (
    <ol className="chsteps" aria-label={t('Progress')}>
      {steps.map((s, k) => (
        <li key={k} className={(s.on ? 'on' : '') + (s.on && s.label === t('Declined') ? ' bad' : '')}>
          <b>{s.on ? '✓' : '○'} {s.label}</b>
          <small>{s.on ? [s.by, s.at ? fmtDate(s.at) : ''].filter(Boolean).join(' · ') : (approved || r.status === 'NEW' ? t('Waiting') : '')}</small>
        </li>))}
    </ol>
  )
}

/** Church charity requests: a church asks the diocese (Hager Sebeket) for help. The kinds of request come from Settings. */
export default function Charity({ me }) {
  const [list, setList] = useState(null)
  const [churches, setChurches] = useState([])
  const [filter, setFilter] = useState('NEW')
  const [ftype, setFtype] = useState('')
  const [fsub, setFsub] = useState('')
  const [fwho, setFwho] = useState('')
  const [fform, setFform] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const [shownIds, setShownIds] = useState({})   // requests whose full detail is open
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

  const narrow = useMemo(() => (list || []).filter(r => {
    if (ftype && r.requestType !== ftype) return false
    if (fsub && r.subCity !== fsub) return false
    if (fwho && (r.requesterType || 'CHURCH') !== fwho) return false
    if (fform && (r.helpForm || 'MONEY') !== fform) return false
    const day = String(r.createdAt || '').slice(0, 10)
    if (from && day < from) return false
    if (to && day > to) return false
    const s = q.trim().toLowerCase()
    return !s || [r.code, r.churchName, r.requesterName, r.details, r.items, r.requesterPhone, r.requesterEmail].some(v => String(v || '').toLowerCase().includes(s))
  }), [list, ftype, fsub, fwho, fform, from, to, q])
  const shown = useMemo(() => narrow.filter(r => filter === 'ALL' || r.status === filter), [narrow, filter])
  const counts = useMemo(() => { const c = { ALL: narrow.length }; narrow.forEach(r => { c[r.status] = (c[r.status] || 0) + 1 }); return c }, [narrow])
  const anyFilter = ftype || fsub || fwho || fform || from || to || q
  const clearFilters = () => { setFtype(''); setFsub(''); setFwho(''); setFform(''); setFrom(''); setTo(''); setQ('') }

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

      <div className="card" style={{ margin: '14px 0' }}>
        <div className="xf-grid">
          <div><label>{t('Status')}</label>
            <select value={filter} onChange={e => setFilter(e.target.value)}>
              {[['ALL', 'All'], ['NEW', 'Waiting for a decision'], ['APPROVED', 'Approved'], ['DONE', 'Help given'], ['DECLINED', 'Declined']].map(([k, l]) => <option key={k} value={k}>{t(l)} · {counts[k] || 0}</option>)}
            </select></div>
          <div><label>{t('Kind of request')}</label>
            <select value={ftype} onChange={e => setFtype(e.target.value)}><option value="">{t('All')}</option>{types.map(x => <option key={x.code} value={x.code}>{name(x)}</option>)}</select></div>
          <div><label>{t('Sub-city')}</label>
            <select value={fsub} onChange={e => setFsub(e.target.value)}><option value="">{t('All')}</option>{(OPTION_LISTS.subCities || []).map(x => <option key={x.code} value={x.code}>{name(x)}</option>)}</select></div>
          <div><label>{t('Who is asking')}</label>
            <select value={fwho} onChange={e => setFwho(e.target.value)}><option value="">{t('All')}</option>{WHO.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></div>
          <div><label>{t('Kind of help')}</label>
            <select value={fform} onChange={e => setFform(e.target.value)}><option value="">{t('All')}</option>{FORMS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></div>
          <div><label>{t('From')}</label><DateInput value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div><label>{t('To')}</label><DateInput value={to} onChange={e => setTo(e.target.value)} /></div>
          <div><label>{t('Search')}</label><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Code, name, phone or words in the request')} /></div>
        </div>
        <p className="muted" style={{ margin: '8px 0 0' }}>{t('{n} request(s) shown', { n: shown.length })}{anyFilter && <> · <button type="button" className="btn ghost sm" onClick={clearFilters}>{t('Clear filters')}</button></>}</p>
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
                <div className="row" style={{ gap: 8, margin: '8px 0 0', flexWrap: 'wrap', alignItems: 'center' }}>
                  {r.amount != null && <b>{money(r.amount)}</b>}
                  {r.helpForm && <small className="muted">{t((FORMS.find(w => w[0] === r.helpForm) || [0, r.helpForm])[1])}</small>}
                  {r.files?.length > 0 && <small className="muted">· {t('{n} document(s)', { n: r.files.length })}</small>}
                  <button type="button" className="btn ghost sm" onClick={() => setShownIds(s => ({ ...s, [r.id]: !s[r.id] }))}>{shownIds[r.id] ? t('Hide details') : t('Show details')}</button>
                </div>
                <Steps r={r} />
                {shownIds[r.id] && <div className="ltr-row" style={{ display: 'block', marginTop: 8 }}>
                <p style={{ margin: '10px 0 4px', whiteSpace: 'pre-wrap' }}>{r.details}</p>
                {(r.requesterPhone || r.requesterEmail) && <p className="muted" style={{ margin: '4px 0' }}>{[r.requesterPhone, r.requesterEmail].filter(Boolean).join(' · ')}</p>}
                {r.items && <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}><b>{t('Goods')}:</b> {r.items}</p>}
                {r.amount != null && <p style={{ margin: '4px 0' }}><b>{money(r.amount)}</b></p>}
                {r.files?.length > 0 && <div style={{ margin: '6px 0' }}>{r.files.map(f => (
                  <div className="row" key={f.id} style={{ gap: 8 }}><span className="grow">{f.originalName} <small className="muted">{fmtSize(f.size)}</small></span>
                    {kindOf(f.originalName) !== 'none' && <button className="btn ghost sm" onClick={() => previewFile('/charity/files/' + f.id, f.originalName, f.size)}>{t('Preview')}</button>}
                    <button className="btn ghost sm" onClick={() => downloadPath('/charity/files/' + f.id, f.originalName).catch(x => setErr(x.message))}>{t('Download')}</button></div>))}</div>}
                </div>}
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
                    <button className="btn sm" onClick={() => { setShownIds(s => ({ ...s, [r.id]: true })); setReview(review?.id === r.id ? null : { id: r.id, opened: {}, read: false }) }}>{review?.id === r.id ? t('Close the check') : t('Check details and approve')}</button>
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
