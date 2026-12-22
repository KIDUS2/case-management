import Skeleton, { Waiting } from '../components/Skeleton.jsx'
import { isFull, FLOW, receptionLocked } from '../ui.js'
import Select from '../components/Select.jsx'
import Icon from '../components/Icon.jsx'
import Journey, { stageOf } from '../components/Journey.jsx'
import DateFilter from '../components/DateFilter.jsx'
import { periodOf, periodQuery } from '../components/PeriodFilter.jsx'
import { useEffect, useRef, useState } from 'react'
import { askConfirm } from '../dialog.js'
import { api, upload, download } from '../api.js'
import { t } from '../i18n.js'
import QRCode from 'qrcode'
import { printCaseSlip } from '../caseSlip.js'
import ChurchLoop from '../components/ChurchLoop.jsx'
import IssueFlags from '../components/IssueFlags.jsx'
import AppointmentPicker from '../components/AppointmentPicker.jsx'
import { InvestigationCard, SubcityCard } from '../components/Collaboration.jsx'
import { previewFile, kindOf } from '../preview.js'
import { topicName, personName, REVIEW, STATUS, ISSUE_STATUS, CATEGORY, catOptions, WORKING, workingOptions, EVENT_ICON, fmtDate, fmtDay, fmtSize, ago, dayDiff, todayStr, addDays, initial, fmtCode, names, copyText, isStaff, isDiocese, fmtId } from '../ui.js'

/** Who resolved an issue, named by the person's real role, so a department head's decision is not shown as Sera Askiyajie's. */
const resolvedByText = i => {
  const r = i.resolvedByRole
  if (r === 'PAPAS') return ' by Papas (final decision)'
  if (r === 'SERA_ASKIYAJIE') return ' by Sera Askiyajie'
  if (r === 'ADMIN') return ' by the administrator'
  if (r && i.resolvedByName) return ' by ' + i.resolvedByName + (i.departmentName ? (i.resolvedByHead ? ' (head of ' + i.departmentName + ')' : ' (' + i.departmentName + ')') : '')
  return i.handlerLevel >= 2 ? ' by Papas (final decision)' : i.handlerLevel === 1 ? ' by Sera Askiyajie' : i.departmentName ? ' by ' + i.departmentName : ''
}

export default function Cases({ me, openId, setOpenId, goNew, fresh, initialQuery }) {
  if (openId) return <CaseDetail me={me} id={openId} fresh={fresh} onBack={() => setOpenId(null)} onOpen={setOpenId} />
  return <CaseList key={initialQuery} me={me} onOpen={setOpenId} goNew={goNew} initialQuery={initialQuery} />
}

function CaseList({ me, onOpen, goNew, initialQuery }) {
  const [q, setQ] = useState(initialQuery || '')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [period, setPeriod] = useState(periodOf('all'))
  const [page, setPage] = useState(0)
  const [data, setData] = useState({ items: [], total: 0, size: 12 })
  const [sum, setSum] = useState(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => { api('/cases/summary?' + periodQuery(period)).then(setSum).catch(e => setErr(e.message)) }, [period])
  useEffect(() => { setPage(0) }, [q, status, kind, period])
  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => {
      const p = new URLSearchParams({ page, size: 12 })
      if (q.trim()) p.set('q', q.trim())
      if (kind) p.set('kind', kind)
      if (period.from) p.set('from', period.from)
      if (period.to) p.set('to', period.to)
      if (status === '@PENDING') p.set('review', 'PENDING')
      else if (status === '@AT_SUBCITY') p.set('review', 'AT_SUBCITY')
      else if (status) p.set('status', status)
      api('/cases?' + p).then(d => { setData(d); setErr('') }).catch(e => setErr(e.message)).finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(t)
  }, [q, status, kind, page, period])

  const pages = Math.max(1, Math.ceil(data.total / data.size))
  const tiles = [
    { key: '', label: 'All cases', n: sum?.total, icon: '' },
    { key: 'OPEN', label: 'Open', n: sum?.open, icon: '' },
    { key: 'REFERRED', label: 'Referred', n: sum?.referred, icon: '' },
    { key: 'COURT', label: 'In court', n: sum?.court, icon: '' },
    { key: 'RESOLVED', label: 'Resolved', n: sum?.resolved, icon: '' },
    ...((sum?.awaitingReview > 0 || me.role === 'SUBCITY') ? [{ key: '@PENDING', label: 'Awaiting review', n: sum?.awaitingReview, icon: '' }, ...(me.role === 'SUBCITY' ? [{ key: '@AT_SUBCITY', label: 'At the sub-city', icon: '' }] : [])] : []),
  ]

  return (
    <>
      <div className="head"><div><h1>Cases</h1><p className="muted">Every report and request that came to the desk.</p></div>
        {(isStaff(me.role) || me.role === 'SUBCITY') && <button className="btn" onClick={goNew}>{t('Register case')}</button>}</div>
      {err && <div className="err">{err}</div>}
      <div className="lbar">
        <label className="lsearch"><span aria-hidden="true"><Icon name="search" /></span><input placeholder={t('Filter by name, phone, email, church or case number…')} value={q} onChange={e => setQ(e.target.value)} />{q && <button type="button" aria-label={t('Clear')} onClick={() => setQ('')}>×</button>}</label>
        <DateFilter value={period} onChange={setPeriod} />
        <Select value={status} onChange={setStatus} label={t('Status')} options={tiles.map(x => ({ value: x.key, label: x.key === '' ? t('All statuses') : `${t(x.label)}${x.n != null ? ' (' + x.n + ')' : ''}` }))} />
        <span className="lcount">{t('Showing {a} of {b}', { a: data.items.length, b: data.total })}</span>
      </div>
      <div className={'ctable' + (loading ? ' fade' : '')} role="table">
        <div className="chead" role="row"><span>{t('Case')}</span><span>{t('Issues')}</span><span>{t('Progress')}</span><span>{t('Status')}</span><span>{t('Waiting')}</span><span>{t('Registered')}</span></div>
        {loading && !data.items.length && <Skeleton rows={6} />}
        {data.items.map(c => {
          const pct = c.issueCount ? Math.round((c.resolvedCount / c.issueCount) * 100) : 0
          return (
            <a key={c.id} role="row" href={'#/cases/' + c.id} className={'crow ' + STATUS[c.status].cls} onClick={e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; e.preventDefault(); onOpen(c.id) }}>
              <span className="c-case">
                <span className="avatar">{initial(c.complainants[0])}</span>
                <span className="grow">
                  <b>{names(c.complainants)}</b>
                  <small>{c.churchName}{c.complainants.length > 1 ? ' · ' + t('group of {n}', { n: c.complainants.length }) : ''}</small>
                  {c.subjects.length > 0 && <small className="about">{t('About: {x}', { x: names(c.subjects) })}</small>}
                </span>
                <span className="codechip">{fmtCode(c.code)}</span>
              </span>
              <span className="c-issues">
                {c.topic && <span className="cat topic"><b>{topicName(c.topic)}</b></span>}
                {c.categories.slice(0, 3).map(k => <span key={k} className="cat">{CATEGORY[k].icon} {CATEGORY[k].label}</span>)}
                {c.categories.length > 3 && <span className="cat more">+{c.categories.length - 3}</span>}
              </span>
              <span className="c-prog" title={t('{a}/{b} resolved', { a: c.resolvedCount, b: c.issueCount })}>
                <span className="pbar"><i style={{ width: pct + '%' }} /></span><small>{c.resolvedCount}/{c.issueCount}{c.letterIssued ? ' · ' : ''}</small>
              </span>
              <span className="c-status">
                <span className={'badge ' + STATUS[c.status].cls}>{c.status !== 'RESOLVED' && c.with ? (c.with === 'PAPAS' ? t('With Papas') : t('With Sera Askiyajie')) : c.status !== 'RESOLVED' && c.resolvedCount > 0 ? t('Partly resolved') : STATUS[c.status].label}</span>
                {c.kind === 'CHARITY' && <span className="badge charity">{t('Charity')}</span>}
                {c.reviewStatus && c.reviewStatus !== 'ACCEPTED' && <span className={'badge review ' + c.reviewStatus.toLowerCase()}>{t(REVIEW[c.reviewStatus])}</span>}
              </span>
              <span className="c-wait">{c.status !== 'RESOLVED' ? <Waiting since={c.createdAt} /> : <small>—</small>}</span>
              <span className="c-date"><small>{fmtDate(c.createdAt)}</small></span>
            </a>
          )
        })}
        {!loading && !data.items.length && (
          <div className="card empty"><br />{q || status ? 'No cases match your search.' : me.role === 'SUBCITY' ? t('You have not submitted a case yet.') : isFull(me.role) ? 'No cases yet. Register the first one!' : 'You only see cases you registered, cases you were added to, or issues sent to your department.'}</div>
        )}
      </div>
      {data.total > data.size && (
        <div className="pager">
          <button className="btn ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>← Previous</button>
          <span className="muted">{t('Page {a} of {b}', { a: page + 1, b: pages })}</span>
          <button className="btn ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </>
  )
}

/** Send the case number to the person: who gets it and where, two big buttons, and what has been sent so far. */
/** Telegram: a private link and QR code for this case, and the paper the person takes home. */
function FollowBlock({ c, me, big = false }) {
  const [tg, setTg] = useState(null)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { setTg(null); setQr(''); api(`/cases/${c.id}/telegram`).then(setTg).catch(() => setTg({ enabled: false })) }, [c.id])
  useEffect(() => { if (tg && tg.url) QRCode.toDataURL(tg.url, { margin: 1, width: big ? 420 : 220 }).then(setQr).catch(() => {}) }, [tg && tg.url])
  const copy = async () => { try { await navigator.clipboard.writeText(tg.url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* the link is shown below */ } }
  return (
    <div className="followblock" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--line, #d8c9a8)' }}>
      <h3 style={{ margin: '0 0 4px', fontSize: big ? '1.15rem' : '1rem' }}>{big ? t('Ask the person to scan this with their phone now') : t('Follow the case in Telegram')}</h3>
      {tg && tg.enabled ? (
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {qr && <img src={qr} alt={t('QR code for Telegram')} width={big ? 210 : 120} height={big ? 210 : 120} style={{ borderRadius: 6, background: '#fff' }} />}
          <div style={{ flex: 1, minWidth: 220 }}>
            <small className="muted">{big ? t('They open the camera or Telegram, scan the code and press Start. Telegram then shows the case number and tells them every time the case moves. This works even if they get no text message or email.') : t('Show this QR code to the person or send them the link. When they press Start in Telegram, they get the case number and every change of progress.')}</small>
            <div className="iact" style={{ marginTop: 8 }}>
              <button type="button" className="btn ghost sm" onClick={copy}>{copied ? t('Copied') : t('Copy link')}</button>
              <button type="button" className="btn ghost sm" onClick={() => printCaseSlip(c, tg.url)}>{t('Print the paper for the person')}</button>
            </div>
            <small className="muted" style={{ display: 'block', marginTop: 6 }}>{tg.linked > 0 ? t('{n} Telegram account(s) follow this case.', { n: tg.linked }) : t('Nobody follows this case in Telegram yet.')}</small>
          </div>
        </div>
      ) : (
        <div className="iact"><small className="muted">{tg ? t('Telegram is not switched on. The paper below has the online tracking code only.') : t('Loading…')}</small>
          {tg && <button type="button" className="btn ghost sm" onClick={() => printCaseSlip(c, null)}>{t('Print the paper for the person')}</button>}</div>
      )}
    </div>
  )
}

function SendCard({ c, me, fix, setErr, fresh }) {
  const [items, setItems] = useState(null)
  const [busy, setBusy] = useState('')
  const [ok, setOk] = useState('')
  const [all, setAll] = useState(false)
  const [stats, setStats] = useState(null)
  const load = () => { if (!isStaff(me.role)) return; api(`/cases/${c.id}/sms`).then(setItems).catch(() => setItems([])); api(`/cases/${c.id}/sms/stats`).then(setStats).catch(() => {}) }
  useEffect(() => { load() }, [c.id])
  if (!isStaff(me.role)) return null
  const people = c.complainants
  const phones = people.filter(p => p.phone), mails = people.filter(p => p.email)
  const canFix = canFixCase(me, c)
  const send = async ch => {
    setBusy(ch); setOk(''); setErr('')
    try { await api(`/cases/${c.id}/sms?channel=${ch}`, { method: 'POST' }); setOk(ch === 'EMAIL' ? t('Email sent.') : t('Text message sent.')); await load() } catch (x) { setErr(x.message) } finally { setBusy('') }
  }
  const addContact = p => { fix.setOpenId(p.id); setTimeout(() => document.getElementById('person-' + p.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60) }
  const STATE = { SENT: ['ok', '', 'Sent'], LOGGED: ['warn', '', 'Prepared only (sending is not switched on)'], FAILED: ['bad', '', 'Not sent'] }
  const last = items && items[0]
  return (
    <section className="card sendcard" aria-label={t('Send the case number')}>
      <div className="sendhead">
        <span className="sendico" aria-hidden="true"></span>
        <div><h2>{t('Send the case number')}</h2><small>{t('The person receives their case number, and any appointment, by text or email.')}</small></div>
      </div>

      <div className="sendto">
        {people.map(p => (
          <div className="sendwho" key={p.id}>
            <b>{personName(p)}</b>
            <span className={'ctag' + (p.phone ? '' : ' none')}>{p.phone || t('no phone number')}</span>
            {p.email ? <span className="ctag">{p.email}{p.messageLang === 'EN' ? ' · EN' : ''}</span>
              : <button type="button" className="ctag add" disabled={!canFix} onClick={() => addContact(p)}>{t('Add email')}</button>}
          </div>
        ))}
      </div>

      {<div className="sendbtns">
        <button type="button" className="sendbtn" disabled={!!busy || !phones.length} onClick={() => send('SMS')}>
          <span aria-hidden="true"></span><b>{busy === 'SMS' ? t('Sending…') : t('Send text message')}</b>
          <small>{phones.length ? t('to {x}', { x: phones.map(p => p.phone).join(', ') }) : t('No phone number on this case')}</small>
        </button>
        <button type="button" className="sendbtn" disabled={!!busy || !mails.length} onClick={() => send('EMAIL')}>
          <span aria-hidden="true"></span><b>{busy === 'EMAIL' ? t('Sending…') : t('Send email')}</b>
          <small>{mails.length ? t('to {x}', { x: mails.map(p => p.email).join(', ') }) : t('Add an email first')}</small>
        </button>
      </div>}
      {ok && <div className="sendok">{ok}</div>}
      {!fresh && <FollowBlock c={c} me={me} />}
      {stats && <p className="muted" style={{ margin: '8px 0 0', ...(stats.resent >= 3 ? { color: '#b3261e', fontWeight: 600 } : null) }}>
        {stats.resent === 0 ? t('The case number has not been sent again.') : t('The case number was sent again {n} time(s). Last by {u} on {d}.', { n: stats.resent, u: stats.lastResentBy || '', d: fmtDate(stats.lastResentAt) })}
        {stats.failed > 0 && ' · ' + t('{n} message(s) did not reach the person.', { n: stats.failed })}
        {stats.resent >= 3 && ' · ' + t('Sent often. Please check the person’s identity before sending it again.')}
      </p>}

      <div className="sendlog">
        {!items ? null : items.length === 0 ? <small>{t('Nothing has been sent to the person yet.')}</small> : <>
          <div className="sendlast">
            {(() => { const [k, ic, lab] = STATE[last.status] || STATE.SENT; return <span className={'sstate ' + k}>{ic} {t(lab)}</span> })()}
            <span>{last.channel === 'EMAIL' ? '' : ''} {last.phone}</span><small>{ago(last.sentAt)}</small>
            {last.status === 'FAILED' && last.error && <small className="serr">{last.error}</small>}
          </div>
          {items.length > 1 && <button type="button" className="linkbtn" onClick={() => setAll(!all)}>{all ? t('Hide earlier messages') : t('Show all {n} messages', { n: items.length })}</button>}
          {all && <ul className="sendall">{items.map((m, k) => { const [cls, ic] = STATE[m.status] || STATE.SENT; return <li key={k}><span className={'sstate ' + cls}>{ic}</span> {m.channel === 'EMAIL' ? '' : ''} {m.phone} <small>{ago(m.sentAt)}</small></li> })}</ul>}
        </>}
      </div>
      <small className="hint">{t('If the person lost their case number, check their ID first. It is only sent to the phone or email already on this case.')}</small>
    </section>
  )
}

/** What a sub-city submitted: the diocese accepts it or returns it with a reason. */
function ReviewBanner({ c, me, onChange, setErr }) {
  const [note, setNote] = useState('')
  const [returning, setReturning] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!c.reviewStatus || c.reviewStatus === 'ACCEPTED') return null
  if (c.reviewStatus === 'AT_SUBCITY') {
    const mine = me.role === 'SUBCITY'
    const up = async () => {
      if (!(await askConfirm(t('Issues still waiting with your departments come back to the desk. The diocese will review the case.'), { title: t('Send this case to the diocese?'), confirmText: t('Send to the diocese') }))) return
      setErr(''); setBusy(true)
      try { onChange(await api(`/cases/${c.id}/to-diocese`, { method: 'POST' })) } catch (x) { setErr(x.message) } finally { setBusy(false) }
    }
    return (
      <div className="reviewbar pending">
        <div className="rvtxt"><b>{t('Handled in the sub-city')}</b>
          <span>{mine ? t('Send each issue to one of your departments. When the case needs the diocese, send it up.') : t('The sub-city is handling this case. It reaches the diocese when the sub-city sends it.')}</span></div>
        {mine && <div className="rvact"><button className="btn sm" disabled={busy} onClick={up}>{t('Send to the diocese')}</button></div>}
      </div>)
  }
  const canReview = isDiocese(me.role)
  const decide = async accept => {
    setErr(''); setBusy(true)
    try { onChange(await api(`/cases/${c.id}/review`, { method: 'POST', body: { accept, note } })); setReturning(false); setNote('') }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (c.reviewStatus === 'RETURNED') return (
    <div className="reviewbar returned"><b>↩ {t('Returned to the sub-city')}</b>
      <span>{c.reviewNote}{c.reviewedBy ? ' · @' + c.reviewedBy : ''}</span></div>)
  return (
    <div className="reviewbar pending">
      <div className="rvtxt"><b>{t('Waiting for review')}</b>
        <span>{canReview ? t('A sub-city sent this case. Nothing can be sent to a department until you accept it.') : t('The diocese has not reviewed this case yet. You will be told when it is accepted or returned.')}</span></div>
      {canReview && !returning && <div className="rvact"><button className="btn sm" disabled={busy} onClick={() => decide(true)}>{t('Accept case')}</button>
        <button className="btn ghost sm" disabled={busy} onClick={() => setReturning(true)}>↩ {t('Return to sub-city')}</button></div>}
      {canReview && returning && <div className="rvret">
        <textarea rows={2} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} placeholder={t('Why is it returned? The sub-city will read this.')} />
        <div className="rvact"><button className="btn sm" disabled={busy || !note.trim()} onClick={() => decide(false)}>{t('Return case')}</button>
          <button className="btn ghost sm" onClick={() => setReturning(false)}>{t('Cancel')}</button></div></div>}
    </div>)
}

/** Who may fix a typing mistake: the administrator any time; officers and reception until the case is finished. */
const canFixCase = (me, c) => (isFull(me.role) || (['OFFICER', 'RECEPTION'].includes(me.role) && c.status !== 'RESOLVED' && !receptionLocked(me, c)))

function FixPerson({ c, p, me, churches, onChange, onClose, setErr }) {
  const [f, setF] = useState({
    fullName: p.fullName || '', churchId: p.churchId || '', workingStatus: p.workingStatus || '', phone: p.phone || '', email: p.email || '', messageLang: p.messageLang || '',
    extraPhones: (p.extraPhones || []).join(', '), employeeId: p.employeeId || '', sebekaGubayeNo: p.sebekaGubayeNo || '', involvement: p.involvement || '',
  })
  const [busy, setBusy] = useState(false)
  const mailRef = useRef(null)
  useEffect(() => { if (!p.email) mailRef.current?.focus() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const save = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      onChange(await api(`/cases/${c.id}/people/${p.id}`, { method: 'PUT', body: {
        fullName: f.fullName.trim(), churchId: Number(f.churchId), workingStatus: f.workingStatus || null, phone: f.phone.trim() || null,
        email: f.email.trim() || null, messageLang: f.messageLang || null, extraPhones: f.extraPhones.split(/[,\n]/).map(x => x.trim()).filter(Boolean),
        employeeId: f.employeeId.trim() || null, sebekaGubayeNo: f.sebekaGubayeNo.trim() || null, involvement: f.involvement.trim() || null } }))
      onClose()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="fixform" onSubmit={save}>
      <div className="grid">
        <div><label>{t('Full name')}</label><input value={f.fullName} onChange={set('fullName')} maxLength={160} required /></div>
        <div><label>{t('Church')}</label>
          <select value={f.churchId} onChange={set('churchId')} required>{churches.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}</select></div>
      </div>
      <div className="grid">
        <div><label>{t('Phone')}</label><input value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={40} /></div>
        <div><label>{t('Email')}</label><input type="email" ref={mailRef} value={f.email} onChange={set('email')} maxLength={120} /></div>
      </div>
      <div><label>{t('Send messages in')}</label>
        <select value={f.messageLang} onChange={set('messageLang')} style={{ maxWidth: 260 }}>
          <option value="">{t('Default (Amharic)')}</option><option value="AM">አማርኛ (Amharic)</option><option value="EN">English</option>
        </select></div>
      <div><label>{t('Other phone numbers (separate with a comma)')}</label><input value={f.extraPhones} onChange={set('extraPhones')} /></div>
      <div className="grid">
        <div><label>{t('Employee ID')}</label><input value={f.employeeId} onChange={set('employeeId')} maxLength={40} /></div>
        <div><label>{t('Sebeka Gubaye number')}</label><input value={f.sebekaGubayeNo} onChange={set('sebekaGubayeNo')} maxLength={40} /></div>
      </div>
      <div className="grid">
        <div><label>{t('Working status')}</label>
          <select value={f.workingStatus} onChange={set('workingStatus')}>{workingOptions().map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label>{t('Role in this case')}</label><input value={f.involvement} onChange={set('involvement')} maxLength={1000} /></div>
      </div>
      <small className="hint">{t('This person’s details are shared by all their cases. Every correction is written in the case history.')}</small>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Save correction')}</button>
        <button type="button" className="btn ghost" onClick={onClose}>{t('Cancel')}</button>
      </div>
    </form>
  )
}

function PersonRow({ p, fix }) {
  const [localEdit, setLocalEdit] = useState(false)
  const controlled = !!(fix && fix.setOpenId)
  const edit = controlled ? fix.openId === p.id : localEdit
  const setEdit = v => (controlled ? fix.setOpenId(v ? p.id : null) : setLocalEdit(v))
  const can = fix && canFixCase(fix.me, fix.c)
  return (
    <div className="prow" id={'person-' + p.id} style={edit ? { flexWrap: 'wrap' } : undefined}>
      <div className="avatar">{initial(p.fullName)}</div>
      <div className="grow">
        <b>{personName(p)}</b>
        <small>{p.employeeId ? '' + fmtId(p.employeeId) + ' · ' : ''}{p.churchName} · {WORKING[p.workingStatus]}{p.phone ? ' · ' + p.phone : ''}{p.email ? ' · ' + p.email : ''}</small>
        {p.involvement && <small className="about">{p.involvement}</small>}
        {p.complaintsAgainst > 1 && <small className="warn">{t('{n} cases are about this person', { n: p.complaintsAgainst })}</small>}
        {p.totalCases > 1 && p.complaintsAgainst <= 1 && <small>{t('In {n} cases on record', { n: p.totalCases })}</small>}
      </div>
      {can && !edit && <button type="button" className="btn ghost sm fixbtn" onClick={() => setEdit(true)}>{t('Correct details')}</button>}
      {can && edit && <div style={{ flexBasis: '100%' }}><FixPerson c={fix.c} p={p} me={fix.me} churches={fix.churches} onChange={fix.onChange} setErr={fix.setErr} onClose={() => setEdit(false)} /></div>}
    </div>
  )
}

function FixIssue({ c, i, onChange, onClose, setErr }) {
  const [cat, setCat] = useState(i.category)
  const [desc, setDesc] = useState(i.description || '')
  const [busy, setBusy] = useState(false)
  const save = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { onChange(await api(`/cases/${c.id}/issues/${i.id}`, { method: 'PUT', body: { category: cat, description: desc.trim() || null } })); onClose() }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="fixform" onSubmit={save}>
      <label>{t('What is it about?')}</label>
      <select value={cat} onChange={e => setCat(e.target.value)}>{catOptions().map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}</select>
      <label>{t('Details')}</label>
      <textarea rows={4} value={desc} maxLength={4000} onChange={e => setDesc(e.target.value)} />
      <small className="hint">{t('Every correction is written in the case history.')}</small>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm" disabled={busy}>{busy ? t('Saving…') : t('Save correction')}</button>
        <button type="button" className="btn ghost sm" onClick={onClose}>{t('Cancel')}</button>
      </div>
    </form>
  )
}

function IssueCard({ i, k, c, me, departments, onChange, setErr }) {
  const [panel, setPanel] = useState(null) // 'refer' | 'resolve' | 'court'
  const suggested = departments.find(d => d.handlesCategory === i.category && (c.reviewStatus === 'AT_SUBCITY' ? !!d.subCity : !d.subCity))
  const [dept, setDept] = useState(i.departmentId || suggested?.id || '')
  const [ret, setRet] = useState(addDays(todayStr(), 7))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [picked, setPicked] = useState([])
  const myFiles = c.files.filter(f => f.issueId === i.id)
  useEffect(() => { if (!dept && suggested) setDept(suggested.id) }, [suggested]) // eslint-disable-line react-hooks/exhaustive-deps
  const st = ISSUE_STATUS[i.status]
  const done = i.status === 'RESOLVED'
  const atSub = c.reviewStatus === 'AT_SUBCITY'   // the sub-city is handling it with its own departments
  const desk = (isStaff(me.role) || (me.role === 'SUBCITY' && atSub))
  const held = !!c.reviewStatus && c.reviewStatus !== 'ACCEPTED' && !atSub   // not reviewed yet: nothing moves
  const ro = false // the administrator works cases like the desk now
  const recLocked = me.role === 'RECEPTION' && (i.status !== 'NEW' || i.handlerLevel > 0 || !!i.departmentId) // left the reception desk: look only
  const canRefer = !ro && !recLocked && desk && !done && !held
  const myTurn = me.role !== 'DEPARTMENT' || i.held || i.queuePosition <= 1
  const ownDept = me.role === 'DEPARTMENT' && i.status === 'REFERRED' && i.departmentId === me.departmentId && i.handlerLevel === 0
  // the desk's choice only goes to Sera Askiyajie as a suggestion while she decides every case (the server does the same)
  const toSeraFirst = !atSub && ((FLOW.seraFinal && ['RECEPTION', 'OFFICER', 'ADMIN'].includes(me.role)) || (FLOW.receptionDirect === false && me.role === 'RECEPTION'))
  const finalSera = FLOW.seraFinal && !atSub   // Sera Askiyajie closes every case; departments only prepare the work
  const isMyDept = me.role === 'DEPARTMENT' && i.status === 'REFERRED' && i.departmentId === me.departmentId
  // the administrator decides in Settings whether a department or an officer may finish a case (Who sees what → Who can do what)
  const mayFinish = me.role === 'OFFICER' && !atSub ? !!(FLOW.perm.resolve || {})[me.role] : true   // a department can always finish its own issue
  const canResolve = !ro && !done && !held && (me.role === 'PAPAS' || (me.role === 'SUBCITY' && atSub) || (me.role === 'SERA_ASKIYAJIE' && i.handlerLevel <= 1)
    || (me.role === 'OFFICER' && mayFinish) || (isMyDept && myTurn && (atSub ? i.handlerLevel === 0 : mayFinish)))
  const canCourt = !ro && ['OFFICER', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) && !done && !held && i.status !== 'COURT'
  const canHold = !ro && !done && !held && i.status === 'REFERRED' && (canResolve || ownDept)
  const upTo = me.role === 'SERA_ASKIYAJIE' ? 2 : me.role === 'PAPAS' ? 0 : Math.min(i.handlerLevel + 1, 2)
  const canPassUp = !finalSera && !atSub && !ro && !done && !held && i.handlerLevel < 2 && (ownDept || (isDiocese(me.role) && me.role !== 'PAPAS' && upTo > i.handlerLevel))
  // while Sera Askiyajie decides every case, the department writes its result and sends it to her
  const canSubmit = !atSub && !ro && !done && isMyDept
  // a department may pass the issue on to another department (the administrator can switch this off in Settings)
  const canForward = !atSub && !ro && !done && isMyDept && i.handlerLevel === 0 && (FLOW.perm.forward || {}).DEPARTMENT !== false
  const canReopen = done && !atSub && ['SERA_ASKIYAJIE', 'PAPAS'].includes(me.role)
  const finalWord = me.role === 'PAPAS' || i.handlerLevel === 2
  const d = i.returnOn ? dayDiff(i.returnOn) : null

  const run = async (path, body) => {
    setBusy(true); setErr('')
    try { onChange(await api(`/cases/${c.id}/issues/${i.id}/${path}`, { method: 'POST', body })); setPanel(null); setNote('') }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const toggleUrgent = async () => {
    setBusy(true); setErr('')
    try { onChange(await api(`/cases/${c.id}/issues/${i.id}/urgent`, { method: 'PUT', body: { urgent: i.priority !== 'URGENT' } })) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const changeWeight = async w => {
    setBusy(true); setErr('')
    try { onChange(await api(`/cases/${c.id}/issues/${i.id}/weight`, { method: 'PUT', body: { weight: Number(w) } })) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const open = p => { setPanel(panel === p ? null : p); setNote(''); setPicked([]); if (p === 'forward') setDept('') }

  const send = async list => {
    const failed = []
    for (const f of list) { try { await upload(`/cases/${c.id}/files?issueId=${i.id}`, f) } catch (x) { failed.push(f.name + ': ' + x.message) } }
    return failed
  }
  // a department finishes an issue only with proof: a document must be on this issue
  const needProof = me.role === 'DEPARTMENT'
  const resolveNow = async () => {
    const others = c.issues.filter(x => x.id !== i.id && x.status !== 'RESOLVED').length
    if (others > 0 && !(await askConfirm(t('This case has {n} other issue(s) that are not finished yet. Finishing this one does not close the case: it closes only when every issue is finished. Finish this issue now?', { n: others }), { title: t('Other issues are still open'), confirmText: t('Finish this issue') }))) return
    setBusy(true); setErr('')
    try {
      // the proof goes on the issue first: the server refuses a department's "finished" without a document
      let failed = []
      if (picked.length) failed = await send(picked)
      if (failed.length) { setErr(t('These files were not saved, so nothing was sent: ') + failed.join(' · ')); return }
      const d = await api(`/cases/${c.id}/issues/${i.id}/resolve`, { method: 'POST', body: { note } })
      onChange(d); setPanel(null); setNote(''); setPicked([])
    } catch (x) { setErr(x.message); try { onChange(await api('/cases/' + c.id)) } catch { /* shown on next open */ } } finally { setBusy(false) }
  }
  const forwardNow = async () => {
    setBusy(true); setErr('')
    try {
      // the files go on the case first: once the issue has left this department, its staff can no longer add to it
      let failed = []
      if (picked.length) failed = await send(picked)
      if (failed.length) { setErr(t('These files were not saved, so nothing was sent: ') + failed.join(' · ')); return }
      onChange(await api(`/cases/${c.id}/issues/${i.id}/forward`, { method: 'POST', body: { departmentId: Number(dept), note } }))
      setPanel(null); setNote(''); setPicked([]); setDept('')
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const attach = async e => {
    const list = [...e.target.files]; e.target.value = ''
    if (!list.length) return
    setBusy(true); setErr('')
    const failed = await send(list)
    try { onChange(await api('/cases/' + c.id)) } catch { /* shown on next open */ }
    if (failed.length) setErr(failed.join(' · '))
    setBusy(false)
  }

  return (
    <div className="issue-row">
      <div className="iicon">{CATEGORY[i.category].icon}</div>
      <div className="issue-body">
        <div className="ihead"><b>{k + 1}. {CATEGORY[i.category].label}</b><span className={'badge ' + st.cls}>{st.icon} {st.label}</span>
          {i.departmentName && <span className="idept">{i.departmentName}</span>}
          <IssueFlags i={i} />
          {i.handlerLevel > 0 && !done && <span className="idept lvl">{i.handlerLevel === 1 ? t('With Sera Askiyajie') : t('With Papas for the final decision')}</span>}
          {i.held && !done && <span className="idept hold">{t('Set aside')}</span>}
          {i.returnOn && !done && <span className={'iret' + (d < 0 ? ' late' : d <= 1 ? ' soon' : '')}>{t('Returns {x}', { x: fmtDay(i.returnOn) + (d < 0 ? ' (overdue)' : d === 0 ? ' (today)' : '') })}</span>}</div>
        <p>{i.description || <span className="muted">No detail written yet.</span>}</p>
        {canFixCase(me, c) && !fixing && !(done && !isFull(me.role)) && me.role !== 'DEPARTMENT' && <button type="button" className="btn ghost sm" onClick={() => setFixing(true)}>{t('Correct')}</button>}
        {fixing && <FixIssue c={c} i={i} onChange={onChange} onClose={() => setFixing(false)} setErr={setErr} />}
        {i.held && !done && <div className="holdbox">{t('Set aside. Waiting for: {x}', { x: i.holdReason || '' })} <small>{t('The cases behind it can be served meanwhile.')}</small></div>}
        {done && <div className="resbox">{t('Resolved {when}{by} (@{who}){note}', { when: ago(i.resolvedAt), by: resolvedByText(i), who: i.resolvedBy, note: i.resolutionNote ? ' — ' + i.resolutionNote : '' })}</div>}
        {myFiles.length > 0 && (
          <div style={{ marginTop: 8 }}>
            {myFiles.map(f => (
              <div className="filerow" key={f.id}><span className="iicon" style={{ width: 32, height: 32 }}><Icon name="file" /></span>
                <div className="grow"><div className="fname">{f.originalName}</div><small>{fmtSize(f.size)} · @{f.uploadedBy} · {ago(f.uploadedAt)}</small></div>
                {kindOf(f.originalName) !== 'none' && <button className="btn ghost sm" onClick={() => previewFile('/files/' + f.id, f.originalName, f.size)}>{t('Preview')}</button>}<button className="btn ghost sm" title={t('Download')} onClick={() => download(f.id, f.originalName).catch(x => setErr(x.message))}><Icon name="download" /></button></div>
            ))}
          </div>
        )}
        {i.courtAt && (
          <div className="courtbox">{t('In court since {d} ·', { d: fmtDate(i.courtAt) })}{' '}
            {i.courtAckAt ? <b>{t('acknowledged by @{u}', { u: i.courtAckBy })}</b> : <b className="warn">{t('waiting for the administrator, Sera Askiyajie or Papas to acknowledge')}</b>}
            {!ro && isFull(me.role) && !i.courtAckAt && <> <button className="btn sm gold" style={{ margin: '0 0 0 8px' }} disabled={busy} onClick={() => run('acknowledge')}>Acknowledge</button></>}
          </div>
        )}
        <div className="iact">
          {canRefer && <button className="btn ghost sm" onClick={() => open('refer')}>{i.departmentId ? 'Send to another department' : 'Send to department'}</button>}
          {!done && !myTurn && me.role === 'DEPARTMENT' && i.departmentId === me.departmentId && <small className="muted">{t('Please finish the cases ahead of this one first. If one of them must wait, set it aside. Or ask the administrator to mark this one urgent.')}</small>}
          {canResolve && <button className="btn ok sm" onClick={() => open('resolve')}>{finalWord ? '' + t('Give the final decision') : '' + t('Mark as finished')}</button>}
          {canReopen && <button className="btn ghost sm" onClick={() => open('reopen')}>{t('Open this issue again')}</button>}
          {canForward && <button className="btn ghost sm" onClick={() => open('forward')}>{t('Send to another department')}</button>}
          {canSubmit && <button className="btn ok sm" onClick={() => open('submit')}>{t('Send the result to Sera Askiyajie')}</button>}
          {canHold && <button className="btn ghost sm" onClick={() => open('hold')}>{t('Set aside for now')}</button>}
          {!ro && i.held && !done && !held && (canResolve || ownDept || desk) && <button className="btn ghost sm" disabled={busy} onClick={() => run('hold', { hold: false })}>▶ {t('Put back in line')}</button>}
          {canPassUp && <button className="btn ghost sm" onClick={() => open('passup')}>{upTo === 2 ? t('Pass up to Papas') : t('Pass up to Sera Askiyajie')}</button>}
          {canCourt && <button className="btn court sm" onClick={() => open('court')}>Take to court</button>}
          {!ro && isFull(me.role) && !done && i.departmentId && i.status === 'REFERRED' && <button className="btn ghost sm" disabled={busy} onClick={toggleUrgent}>{i.priority === 'URGENT' ? '↩ ' + t('Remove urgent') : '' + t('Mark urgent')}</button>}
          {!ro && isFull(me.role) && !done && <label className="wtpick" title={t('How much time this case takes. Heavier cases are served first.')}>{t('Weight')}
            <select value={i.weight || 1} disabled={busy} onChange={e => changeWeight(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{n}</option>)}</select></label>}
          {(desk || me.role === 'DEPARTMENT') && <label className="btn ghost sm" style={{ margin: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>Attach file<input type="file" multiple hidden disabled={busy} accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={attach} /></label>}
        </div>
        {panel === 'hold' && (
          <div className="panel">
            <label>{t('What is it waiting for?')}</label>
            <textarea rows={2} autoFocus value={note} maxLength={500} onChange={e => setNote(e.target.value)} placeholder={t('e.g. papers from the church, a meeting with the priest')} />
            <div className="iact"><button className="btn sm" disabled={busy || !note.trim()} onClick={() => run('hold', { hold: true, reason: note })}>{busy ? t('Saving…') : '' + t('Set aside')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{t('A long case should not keep simple cases waiting. Set it aside and serve the next one. It keeps its place and can be put back in line.')}</small>
          </div>
        )}
        {panel === 'reopen' && (
          <div className="panel">
            <label>{t('Why is this issue opened again?')}</label>
            <textarea rows={3} autoFocus value={note} maxLength={2000} onChange={e => setNote(e.target.value)} />
            <div className="iact"><button className="btn sm" disabled={busy || !note.trim()} onClick={() => run('reopen', { text: note })}>{busy ? t('Saving…') : t('Open it again')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{t('It goes back to its department (or to the desk if it had none) and the case is open again. The history keeps what was done before.')}</small>
          </div>
        )}
        {panel === 'forward' && (
          <div className="panel">
            <label>{t('Which department should do the next step?')}</label>
            <select value={dept} onChange={e => setDept(e.target.value)}>
              <option value="">{t('Choose…')}</option>
              {departments.filter(x => x.active && !x.subCity && x.id !== me.departmentId).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <label>{t('Why does it go there, and what was done so far?')}</label>
            <textarea rows={3} value={note} maxLength={2000} onChange={e => setNote(e.target.value)} />
            <label className="drop" style={{ marginTop: 8, padding: 10 }}>{picked.length ? picked.map(f => f.name).join(', ') : t('Attach the documents (optional)')}
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={e => { const f = Array.from(e.target.files); e.target.value = ''; setPicked(l => [...l, ...f]) }} /></label>
            <div className="iact"><button className="btn sm" disabled={busy || !dept || !note.trim()} onClick={forwardNow}>{busy ? t('Sending…') : t('Send to that department')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{t('The documents are saved on the case first, so the next department can read them. Sera Askiyajie can still see everything.')}</small>
          </div>
        )}
        {panel === 'submit' && (
          <div className="panel">
            <label>{t('What did the department do or find? This is sent to Sera Askiyajie, who gives the decision.')}</label>
            <textarea rows={4} autoFocus value={note} maxLength={2000} onChange={e => setNote(e.target.value)} />
            <div className="iact"><button className="btn sm" disabled={busy || !note.trim()} onClick={() => run('submit-work', { text: note })}>{busy ? t('Sending…') : t('Send the result')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{t('You can still add notes. Sera Askiyajie closes the case.')}</small>
          </div>
        )}
        {panel === 'passup' && (
          <div className="panel">
            <label>{upTo === 2 ? t('Why does Papas need to decide this?') : t('Why does Sera Askiyajie need to see this?')}</label>
            <textarea rows={3} autoFocus value={note} maxLength={2000} onChange={e => setNote(e.target.value)} />
            <div className="iact"><button className="btn sm" disabled={busy || !note.trim()} onClick={() => run('escalate', { text: note })}>{busy ? t('Sending…') : '' + t('Pass it up')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{t('The department can no longer close it. You will see it again when it is decided.')}</small>
          </div>
        )}
        {panel === 'refer' && (
          <div className="panel">
            <div className="two">
              <div><label>Department</label>
                <select value={dept} onChange={e => setDept(e.target.value)}>
                  <option value="">Choose…</option>
                  {departments.filter(x => x.active && (atSub ? !!x.subCity : !x.subCity)).map(x => <option key={x.id} value={x.id}>{t('{x}{s}', { x: x.name, s: x.id === suggested?.id ? ' ★suggested' : '' })}</option>)}
                </select></div>
              </div>
            <label>{t('Appointment day')}</label>
            <AppointmentPicker value={ret} onChange={setRet} />
            <label>Note for the department (optional)</label>
            <textarea rows={2} value={note} maxLength={2000} onChange={e => setNote(e.target.value)} />
            <div className="iact"><button className="btn sm" disabled={busy || !dept} onClick={() => run('refer', { departmentId: Number(dept), returnOn: ret || null, note })}>{busy ? t('Sending…') : toSeraFirst ? t('Suggest to Sera Askiyajie') : t('Send now')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>{t('Cancel')}</button></div>
            <small>{toSeraFirst ? t('Sera Askiyajie is told and chooses the department. The department you picked is sent as a suggestion.') : t('The department is notified straight away. The person gets an appointment spot on that day and a text message.')}</small>
          </div>
        )}
        {panel === 'resolve' && (
          <div className="panel">
            <label>{finalWord ? t('What is your decision?') : t('What was done? (the desk and admin are notified)')}</label>
            <textarea rows={3} autoFocus value={note} maxLength={4000} onChange={e => setNote(e.target.value)} />
            <label className="drop" style={{ marginTop: 8, padding: 10 }}>{picked.length ? picked.map(f => f.name).join(', ') : needProof && myFiles.length === 0 ? t('Attach the paper or proof (required)') : t('Attach the paper or proof (optional)')}
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={e => { const f = Array.from(e.target.files); e.target.value = ''; setPicked(l => [...l, ...f]) }} /></label>
            <div className="iact"><button className="btn ok sm" disabled={busy || (needProof && myFiles.length === 0 && picked.length === 0)} onClick={resolveNow}>{busy ? t('Saving…') : finalWord ? '' + t('Save the decision') : '' + t('Confirm finished')}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>Cancel</button></div>
          </div>
        )}
        {panel === 'court' && (
          <div className="panel">
            <label>Court details (optional)</label>
            <textarea rows={2} autoFocus value={note} maxLength={4000} onChange={e => setNote(e.target.value)} placeholder="Court, case number, next hearing…" />
            <div className="iact"><button className="btn court sm" disabled={busy} onClick={() => run('court', { note })}>{busy ? 'Saving…' : 'Mark as in court'}</button>
              <button className="btn ghost sm" onClick={() => setPanel(null)}>Cancel</button></div>
            <small>{t('The administrator, Sera Askiyajie and Papas are notified; one of them acknowledges it.')}</small>
          </div>
        )}
      </div>
    </div>
  )
}

function AddPerson({ c, churches, onChange, setErr, onDone }) {
  const blank = { role: 'INVOLVED', fullName: '', churchName: '', phone: '', workingStatus: 'ACTIVE_EMPLOYEE', involvement: '' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  const set = patch => setF(x => ({ ...x, ...patch }))
  const save = async e => {
    e.preventDefault(); setErr('')
    const church = churches.find(x => x.name.toLowerCase() === f.churchName.trim().toLowerCase())
    if (!church) return setErr('Please choose the church from the list (start typing its name).')
    setBusy(true)
    try {
      onChange(await api(`/cases/${c.id}/parties`, { method: 'POST', body: { role: f.role, person: { fullName: f.fullName.trim(), churchId: church.id, phone: f.phone, workingStatus: f.workingStatus, involvement: f.involvement } } }))
      setF(blank); onDone()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="panel" onSubmit={save}>
      <label>Who are they to this case?</label>
      <select value={f.role} onChange={e => set({ role: e.target.value })}>
        <option value="INVOLVED">Called in / involved (witness, accountant, other employee…)</option>
        <option value="SUBJECT">Another person the case is about</option>
        <option value="COMPLAINANT">Another person reporting</option>
      </select>
      <label>Full name</label><input value={f.fullName} onChange={e => set({ fullName: e.target.value })} required maxLength={160} autoFocus />
      <div className="two">
        <div><label>Church</label><input list="church-list-detail" value={f.churchName} onChange={e => set({ churchName: e.target.value })} placeholder="Start typing…" required /></div>
        <div><label>Phone (optional)</label><input value={f.phone} onChange={e => set({ phone: e.target.value })} inputMode="tel" maxLength={40} /></div>
      </div>
      <label>{t('Work status')}</label>
      <select value={f.workingStatus} onChange={e => set({ workingStatus: e.target.value })}>{workingOptions().map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label>What are they involved in? (what they said or provided)</label>
      <textarea rows={3} value={f.involvement} maxLength={1000} onChange={e => set({ involvement: e.target.value })} placeholder="e.g. Cashier in 2024, handed over the cash book." />
      <div className="iact"><button className="btn sm" disabled={busy}>{busy ? 'Adding…' : 'Add to case'}</button><button type="button" className="btn ghost sm" onClick={onDone}>Cancel</button></div>
      <small>Add their paper afterwards with “Attach file” on the issue, or in Documents.</small>
    </form>
  )
}

function InvolvedCard({ c, me, churches, onChange, setErr }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card">
      <h2>Other people involved <span className="count">{c.involved.length}</span></h2>
      {c.involved.length === 0 && !open && <p className="muted">No one else has been called in yet.</p>}
      {c.involved.map(p => <PersonRow key={p.id} p={p} fix={{ c, me, churches, onChange, setErr }} />)}
      <datalist id="church-list-detail">{churches.map(x => <option key={x.id} value={x.name} />)}</datalist>
      {open ? <AddPerson c={c} churches={churches} onChange={onChange} setErr={setErr} onDone={() => setOpen(false)} />
        : <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setOpen(true)}>Call in another person</button>}
    </div>
  )
}

/** Admin only: who else may open this case. */
function AccessCard({ c, setErr }) {
  const [grants, setGrants] = useState(null)
  const [users, setUsers] = useState([])
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api(`/cases/${c.id}/access`).then(setGrants).catch(e => setErr(e.message))
    api('/users').then(setUsers).catch(() => {})
  }, [c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!grants) return null
  const taken = new Set(grants.map(g => g.userId))
  const options = users.filter(u => u.active && u.role !== 'ADMIN' && !u.canViewAll && !taken.has(u.id) && u.username !== c.createdBy)
  const add = async () => {
    if (!pick) return
    setBusy(true); setErr('')
    try { setGrants(await api(`/cases/${c.id}/access`, { method: 'POST', body: { userId: Number(pick) } })); setPick('') } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const remove = async g => { setErr(''); try { setGrants(await api(`/cases/${c.id}/access/${g.userId}`, { method: 'DELETE' })) } catch (x) { setErr(x.message) } }
  return (
    <div className="card">
      <h2>Who can open this case <span className="count">{grants.length}</span></h2>
      <p className="hint">{t('Administrators, people with the “see all cases” privilege, @{u} (who registered it) and the departments it was sent to always have access. Add anyone else here.', { u: c.createdBy })}</p>
      {grants.map(g => (
        <div className="filerow" key={g.userId}><span className="avatar sm">{initial(g.fullName)}</span>
          <div className="grow"><div className="fname">{g.fullName}</div><small>{t('@{u} · added by @{b}', { u: g.username, b: g.grantedBy })} · {ago(g.grantedAt)}</small></div>
          <button className="btn x" onClick={() => remove(g)}>Remove</button></div>
      ))}
      {grants.length === 0 && <p className="muted">Nobody else has been added.</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <select style={{ flex: '1 1 180px' }} value={pick} onChange={e => setPick(e.target.value)}>
          <option value="">Add a person…</option>
          {options.map(u => <option key={u.id} value={u.id}>{u.fullName} (@{u.username})</option>)}
        </select>
        <button className="btn sm" style={{ margin: 0 }} disabled={!pick || busy} onClick={add}>Give access</button>
      </div>
    </div>
  )
}

function AddIssue({ c, departments, onChange, setErr }) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState('HR')
  const [desc, setDesc] = useState('')
  const [dept, setDept] = useState('')
  const [ret, setRet] = useState(addDays(todayStr(), 7))
  const [busy, setBusy] = useState(false)
  const save = async e => {
    e.preventDefault(); setErr('')
    if (cat !== 'UNCLEAR' && !desc.trim()) return setErr(t('Please describe the new sub-case, or mark it “Not clear yet”'))
    setBusy(true)
    try {
      onChange(await api(`/cases/${c.id}/issues`, { method: 'POST', body: { category: cat, description: desc, departmentId: dept ? Number(dept) : null, returnOn: dept ? ret || null : null } }))
      setDesc(''); setDept(''); setOpen(false)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (!open) return <button className="btn ghost" onClick={() => setOpen(true)}>Add a sub-case</button>
  return (
    <form className="panel" onSubmit={save}>
      <h2>New sub-case</h2>
      <select value={cat} onChange={e => setCat(e.target.value)}>
        {catOptions().map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
      </select>
      <textarea rows={3} placeholder="Describe the cause…" value={desc} maxLength={4000} onChange={e => setDesc(e.target.value)} autoFocus />
      {departments.length > 0 && (
        <div className="grid" style={{ marginTop: 8 }}>
          <div><label>Send to a department now? (optional)</label>
            <select value={dept} onChange={e => setDept(e.target.value)}>
              <option value="">Keep with the desk for now</option>
              {departments.filter(d => d.active).map(d => <option key={d.id} value={d.id}>{d.name}{d.handlesCategory === cat ? ' ★' : ''}</option>)}
            </select></div>
          {dept && <div style={{ gridColumn: '1 / -1' }}><label>{t('Appointment day')}</label><AppointmentPicker value={ret} onChange={setRet} /></div>}
        </div>
      )}
      <div className="iact"><button className="btn sm" disabled={busy}>Add sub-case</button><button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  )
}

function RelatedCard({ c, onOpen, onChange, setErr }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const linked = new Set(c.linkedCaseIds || [])
  const link = async e => {
    e.preventDefault(); if (!code.trim()) return
    setBusy(true); setErr('')
    try { onChange(await api(`/cases/${c.id}/links`, { method: 'POST', body: { code: code.trim() } })); setCode(''); setOpen(false) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const unlink = async o => { setErr(''); try { onChange(await api(`/cases/${c.id}/links/${o.id}`, { method: 'DELETE' })) } catch (x) { setErr(x.message) } }
  return (
    <div className="card">
      <h2>Related cases {c.relatedCases.length > 0 && <span className="count">{c.relatedCases.length}</span>}</h2>
      {c.relatedCases.length === 0 && <p className="muted">None of these people are in another case.</p>}
      {c.relatedCases.map(o => (
        <div key={o.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="mini" style={{ flex: 1 }} onClick={() => onOpen(o.id)}>
            <span><b>{fmtCode(o.code)}</b><small>{names(o.complainants)}{o.subjects.length ? ' → ' + names(o.subjects) : ''}{linked.has(o.id) ? ' · ' : ''}</small></span>
            <span className={'badge ' + STATUS[o.status].cls}>{STATUS[o.status].label}</span>
          </button>
          {linked.has(o.id) && <button className="btn x" title="Remove link" onClick={() => unlink(o)}><Icon name="close" /></button>}
        </div>
      ))}
      {open ? (
        <form onSubmit={link} style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <input style={{ flex: '1 1 160px' }} placeholder="Case code, e.g. K7M-2QX" value={code} onChange={e => setCode(e.target.value)} autoFocus autoCapitalize="characters" />
          <button className="btn sm" style={{ margin: 0 }} disabled={busy || !code.trim()}>Link</button>
          <button type="button" className="btn ghost sm" style={{ margin: 0 }} onClick={() => { setOpen(false); setCode('') }}>Cancel</button>
        </form>
      ) : <button className="btn ghost" style={{ marginTop: 10 }} onClick={() => setOpen(true)}>Link another case</button>}
    </div>
  )
}

/** Documents the case still needs from the person. The office writes them; after the person brings them and the files are added below, mark each as received. */
function DocsNeeded({ c, setErr, canEdit = true }) {
  const [list, setList] = useState([])
  const [what, setWhat] = useState('')
  const load = () => api(`/cases/${c.id}/doc-requests`).then(setList).catch(() => {})
  useEffect(() => { load() }, [c.id])
  const add = async e => {
    e.preventDefault(); if (!what.trim()) return
    try { await api(`/cases/${c.id}/doc-requests`, { method: 'POST', body: { what: what.trim() } }); setWhat(''); load() } catch (x) { setErr(x.message) }
  }
  const got = async r => { try { await api(`/cases/${c.id}/doc-requests/${r.id}/received`, { method: 'POST' }); load() } catch (x) { setErr(x.message) } }
  const drop = async r => { try { await api(`/cases/${c.id}/doc-requests/${r.id}`, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) } }
  const open = list.filter(r => !r.receivedAt)
  return (
    <div className="card">
      <h2>{t('Documents needed')} <span className="count">{open.length}</span></h2>
      <p className="hint">{t('Write each document the person must bring. When they bring it, add the file under Documents and mark it received.')}</p>
      {list.map(r => (
        <div className="filerow" key={r.id}>
          <div className="grow"><div className="fname" style={r.receivedAt ? { textDecoration: 'line-through', opacity: .7 } : null}>{r.what}</div>
            <small>{r.receivedAt ? t('Received') + ' · @' + r.receivedBy + ' · ' + ago(r.receivedAt) : t('Asked') + ' · @' + r.requestedBy + ' · ' + ago(r.requestedAt)}</small></div>
          {canEdit && !r.receivedAt && <button className="btn ghost sm" onClick={() => got(r)}>{t('Mark received')}</button>}
          {canEdit && !r.receivedAt && <button className="btn x" onClick={() => drop(r)} aria-label={t('Remove')}><Icon name="trash" /></button>}
        </div>))}
      {canEdit && <form className="row" onSubmit={add} style={{ gap: 8, marginTop: 8 }}>
        <input style={{ flex: '1 1 220px' }} maxLength={500} placeholder={t('For example: copy of the ID card')} value={what} onChange={e => setWhat(e.target.value)} />
        <button className="btn sm" style={{ margin: 0 }} disabled={!what.trim()}>{t('Ask for it')}</button>
      </form>}
    </div>
  )
}

function Files({ c, me, onChange, setErr }) {
  const [busy, setBusy] = useState(false)
  const add = async e => {
    const picked = [...e.target.files]; e.target.value = ''
    if (!picked.length) return
    setBusy(true); setErr('')
    const failed = []
    for (const f of picked) { try { await upload(`/cases/${c.id}/files`, f) } catch (x) { failed.push(f.name + ': ' + x.message) } }
    try { onChange(await api('/cases/' + c.id)) } catch { /* list refresh failed; next open will show it */ }
    if (failed.length) setErr(failed.join(' · '))
    setBusy(false)
  }
  const remove = async f => {
    if (!(await askConfirm(t('Remove “{f}”?', { f: f.originalName }), { title: 'Remove this file?', confirmText: 'Remove', danger: true }))) return
    try { await api('/files/' + f.id, { method: 'DELETE' }); onChange(await api('/cases/' + c.id)) } catch (x) { setErr(x.message) }
  }
  return (
    <div className="card">
      <h2>Documents <span className="count">{c.files.length}</span></h2>
      {c.files.length === 0 && <p className="muted">No files yet. Add the letter, scans or evidence.</p>}
      {c.files.map(f => (
        <div className="filerow" key={f.id}>
          <span className="iicon"><Icon name="file" /></span>
          <div className="grow"><div className="fname">{f.originalName}</div><small>{f.stage === 'REQUEST' ? t('Comment to the church') + ' · ' : f.stage === 'FINDING' ? t('Church reply') + ' · ' : ''}{f.issueId ? 'Issue ' + (c.issues.findIndex(i => i.id === f.issueId) + 1) + ' · ' : ''}{fmtSize(f.size)} · @{f.uploadedBy} · {ago(f.uploadedAt)}</small></div>
          {kindOf(f.originalName) !== 'none' && <button className="btn ghost sm" onClick={() => previewFile('/files/' + f.id, f.originalName, f.size)}>{t('Preview')}</button>}<button className="btn ghost sm" title={t('Download')} onClick={() => download(f.id, f.originalName).catch(x => setErr(x.message))}><Icon name="download" /></button>
          {['OFFICER', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) && <button className="btn x" onClick={() => remove(f)} aria-label="Remove file"><Icon name="trash" /></button>}
        </div>
      ))}
      {<label className="drop">{busy ? 'Uploading…' : 'Add files (PDF, image, Word, Excel · up to 10 MB each)'}
        <input type="file" multiple disabled={busy} accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={add} /></label>}
    </div>
  )
}

function Timeline({ c, onChange, setErr }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const add = async e => {
    e.preventDefault(); if (!text.trim()) return
    setBusy(true); setErr('')
    try { onChange(await api(`/cases/${c.id}/notes`, { method: 'POST', body: { note: text } })); setText('') } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="card">
      <h2>History</h2>
      <form onSubmit={add} style={{ marginBottom: 16 }}>
        <textarea rows={2} value={text} maxLength={4000} placeholder="Add a note to the history…" onChange={e => setText(e.target.value)} />
        <button className="btn sm" disabled={busy || !text.trim()} style={{ marginTop: 8 }}>Add note</button>
      </form>
      <ul className="timeline">
        {c.events.map(e => (
          <li key={e.id}>
            <span className="tdot">{EVENT_ICON[e.type] || '•'}</span>
            <div className="grow"><p>{e.message}</p><small>@{e.actor} · {fmtDate(e.createdAt)}</small></div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CaseDetail({ me, id, fresh, onBack, onOpen }) {
  const [c, setC] = useState(null)
  const [err, setErr] = useState('')
  const [fatal, setFatal] = useState('')
  const [copied, setCopied] = useState(false)
  const [departments, setDepartments] = useState([])
  const [churches, setChurches] = useState([])
  const [tab, setTab] = useState('overview')
  const recLocked = me.role === 'RECEPTION' && (c?.issues || []).some(i => i.status !== 'NEW' || i.handlerLevel > 0 || !!i.departmentId)
  const desk = isStaff(me.role) && me.role !== 'DEPARTMENT' && !recLocked
  const [openFix, setOpenFix] = useState(null)
  const fixCtx = { c, me, churches, onChange: setC, setErr, openId: openFix, setOpenId: setOpenFix }

  useEffect(() => { setTab('overview') }, [id])
  useEffect(() => { setC(null); setFatal(''); api('/cases/' + id).then(setC).catch(e => setFatal(e.message)) }, [id])
  useEffect(() => { api('/departments').then(setDepartments).catch(() => {}); api('/churches').then(setChurches).catch(() => {}) }, [])

  if (fatal) return <><button className="btn ghost" onClick={onBack}>← Back</button><div className="err">{fatal}</div></>
  if (!c) return <div className="muted">Loading…</div>
  const st = STATUS[c.status]
  const copy = async () => { if (await copyText(fmtCode(c.code))) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }
  const resolved = c.issues.filter(i => i.status === 'RESOLVED').length
  const comingBack = c.issues.some(i => i.returnOn && i.status !== 'RESOLVED')
  const setLetter = async issued => { setErr(''); try { setC(await api(`/cases/${c.id}/letter`, { method: 'PUT', body: { issued } })) } catch (x) { setErr(x.message) } }
  const waiting = c.issues.filter(i => i.status !== 'RESOLVED').length
  const nextStep = c.reviewStatus === 'PENDING' ? 'Waiting for the diocese to review and accept this case.'
    : c.reviewStatus === 'AT_SUBCITY' ? 'Send each issue to a department of your sub-city. Send the case to the diocese only when it needs it.'
    : c.status === 'RESOLVED' ? (c.letterIssued || !desk ? 'Everything is finished. Nothing more to do.' : 'Everything is finished. Issue the letter if the person needs one.')
    : c.status === 'OPEN' ? (desk ? 'Send each issue to the right department.' : 'The desk is deciding where each issue goes.')
    : waiting === 1 ? 'One issue is still with a department.' : 'Issues are still with departments: {n} to go.'
  const tabs = [
    ['overview', '', 'Overview', null],
    ['people', '', 'People and access', c.complainants.length + c.subjects.length + (c.involved?.length || 0)],
    ['files', '', 'Files and related', c.files.length + (c.relatedCases?.length || 0)],
    ['activity', '', 'Activity', c.events?.length || 0],
  ]
  const arrived = async () => { setErr(''); try { setC(await api(`/cases/${c.id}/arrived`, { method: 'POST' })) } catch (x) { setErr(x.message) } }

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb"><button onClick={onBack}>{t('Cases')}</button><span aria-hidden="true">›</span><b>{fmtCode(c.code)}</b></nav>
      {fresh && (
        <div className="fresh">{me.role === 'SUBCITY' ? <><b>{t('Case registered.')}</b> {t('It stays in your sub-city. Send it to a department, or to the diocese when it needs it.')}</> : <><b>Case registered.</b> Give this code to the person. They can quote it when they come back, and staff can type it to find the case at once.</>}
          {fresh.failed?.length > 0 && <div className="warn" style={{ marginTop: 6 }}>{t('These files could not be uploaded: {f}. Add them again below.', { f: fresh.failed.join(', ') })}</div>}
          <FollowBlock c={c} me={me} big />
        </div>
      )}
      {err && <div className="err">{err}</div>}
      <ReviewBanner c={c} me={me} onChange={setC} setErr={setErr} />
      {c.kind === 'CHARITY' && <div className="charitybar"><b>{t('Charity request')}</b> {t('This is a request for help, not an issue. Decide whether and how the church helps, and write it when you finish.')}</div>}
      {c.subCitySolved && <div className="charitybar solved"><b>{t('Already solved by the sub-city')}</b> {t('Shared with the diocese for your information.')}</div>}
      <div className={'hero-card ' + st.cls}>
        <div className="grow">
          <small className="onhero">Case code</small>
          <div className="bigcode">{fmtCode(c.code)}</div>
          {c.topic && <div className="onhero" style={{ fontWeight: 700, fontSize: '1.05rem' }}>{topicName(c.topic)}</div>}
          <div className="onhero">{names(c.complainants.map(p => personName(p)))}{c.complainants.length > 1 ? ' · ' + t('group of {n}', { n: c.complainants.length }) : ''}</div>
          {c.expectedPeople && <div className={'onhero expectline' + (c.complainants.length < c.expectedPeople ? ' short' : '')}>{t('{a} of {b} expected people listed', { a: c.complainants.length, b: c.expectedPeople })}{c.complainants.length < c.expectedPeople && desk ? ' · ' + t('Add the others in People and access') : ''}</div>}
          <div className="onhero" style={{ marginTop: 6 }}>{t('{a} of {b} issues resolved', { a: resolved, b: c.issues.length })}</div>
          <div className="progress"><i style={{ width: (c.issues.length ? (resolved / c.issues.length) * 100 : 0) + '%' }} /></div>
          <Journey stage={stageOf(c.status, c.reviewStatus === 'PENDING')} dark />
          <p className="nextstep"><b>{t('Next step')}:</b> {t(nextStep, { n: waiting })}</p>
        </div>
        <div className="heroside">
          <span className="badge light">{st.icon} {c.status !== 'RESOLVED' && resolved > 0 ? t('Partly resolved') + ' · ' + resolved + '/' + c.issues.length : st.label}</span>
          <button className="btn light sm" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>
          {desk && comingBack && <button className="btn gold sm" onClick={arrived}>Person is here</button>}
        </div>
      </div>

      {c.reviewStatus !== 'PENDING' && <SendCard c={c} me={me} fix={fixCtx} setErr={setErr} fresh={fresh} />}

      <div className="tabs ctabs" role="tablist">
        {tabs.map(([k, icon, label, n]) => <button key={k} role="tab" aria-selected={tab === k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{icon} {t(label)}{n ? <em>{n}</em> : null}</button>)}
      </div>

      {tab === 'overview' && (
        <div className="cols">
          <div>
            <div className="card">
              <h2>Issues <span className="count">{c.issues.length}</span> <small className="inl">each issue is a sub-case with its own status, department and files</small></h2>
              {c.issues.map((i, k) => <IssueCard key={i.id} i={i} k={k} c={c} me={me} departments={departments} onChange={setC} setErr={setErr} />)}
              {desk && <AddIssue c={c} departments={departments} onChange={setC} setErr={setErr} />}
            </div>
            <div className="card">
              <h2>Discussion notes</h2>
              <p className="notes">{c.discussionNotes || <span className="muted">No notes were written.</span>}</p>
              <span className={'pill ' + (c.letterIssued ? 'yes' : 'no')}>{c.letterIssued ? 'Letter issued' : 'Letter not issued yet'}</span>
              {desk && <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => setLetter(!c.letterIssued)}>{c.letterIssued ? 'Undo' : 'Mark as issued'}</button>}
              <small style={{ marginTop: 12 }}>{t('Registered {d} by @{u}', { d: fmtDate(c.createdAt), u: c.createdBy })}</small>
            </div>
            {receptionLocked(me, c) && <p className="hint">{t('This case has left the reception desk. Only the department and Sera Askiyajie can change it now. You can still see its status.')}</p>}
            {<ChurchLoop c={c} me={me} setErr={setErr} onChanged={() => api('/cases/' + c.id).then(setC).catch(() => {})} />}
          </div>
          <div>
            <div className="card">
              <h2>{c.complainants.length > 1 ? t('Reported by a group ({n})', { n: c.complainants.length }) : t('Reported by')}</h2>
              {c.complainants.map(p => <PersonRow key={p.id} p={p} fix={fixCtx} />)}
            </div>
            <div className="card">
              <h2>Who it is about</h2>
              {c.subjects.length === 0 && <p className="muted">No one in particular. This is a request or general matter.</p>}
              {c.subjects.map(p => <PersonRow key={p.id} p={p} fix={fixCtx} />)}
            </div>
            {me.role !== 'RECEPTION' && <InvestigationCard c={c} me={me} setErr={setErr} />}
            {c.reviewStatus !== 'PENDING' && <SubcityCard c={c} me={me} setErr={setErr} />}
          </div>
        </div>
      )}

      {tab === 'people' && (
        <div className="cols">
          <div>
            <div className="card">
              <h2>{c.complainants.length > 1 ? t('Reported by a group ({n})', { n: c.complainants.length }) : t('Reported by')}</h2>
              {c.complainants.map(p => <PersonRow key={p.id} p={p} fix={fixCtx} />)}
            </div>
            <div className="card">
              <h2>Who it is about</h2>
              {c.subjects.length === 0 && <p className="muted">No one in particular. This is a request or general matter.</p>}
              {c.subjects.map(p => <PersonRow key={p.id} p={p} fix={fixCtx} />)}
            </div>
          </div>
          <div>
            {me.role !== 'SUBCITY' && <InvolvedCard c={c} me={me} churches={churches} onChange={setC} setErr={setErr} />}
            {isFull(me.role) && <AccessCard c={c} setErr={setErr} />}
          </div>
        </div>
      )}

      {tab === 'files' && (
        <div className="cols">
          <div><DocsNeeded c={c} setErr={setErr} canEdit={!receptionLocked(me, c)} /><Files c={c} me={me} onChange={setC} setErr={setErr} /></div>
          <div>{me.role !== 'SUBCITY' && <RelatedCard c={c} onOpen={onOpen} onChange={setC} setErr={setErr} />}</div>
        </div>
      )}

      {tab === 'activity' && <Timeline c={c} onChange={setC} setErr={setErr} />}
    </>
  )
}
