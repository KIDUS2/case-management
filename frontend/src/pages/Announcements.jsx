import { useEffect, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import { isFull, dashCode, fmtDayFull } from '../ui.js'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ago, fmtDate } from '../ui.js'
import { askConfirm, askText, notify } from '../dialog.js'

const today = () => new Date().toISOString().slice(0, 10)
const blank = { subjectAm: '', subjectEn: '', bodyAm: '', bodyEn: '' }

/** Tell customers something that affects them, for example "your appointment is moved". Each person gets it in their own language. */
/** The history line saying who an announcement went to, in the screen language, with the case code written as on the case page. */
const audienceText = a => {
  let m
  if (!a) return ''
  if ((m = /^Case ([A-Za-z0-9-]+)$/.exec(a))) return t('Case {c}', { c: dashCode(m[1].replace(/-/g, '')) })
  if ((m = /^Chosen cases \((\d+)\)$/.exec(a))) return t('Chosen cases ({n})', { n: m[1] })
  if ((m = /^Appointments on (\d{4}-\d{2}-\d{2})$/.exec(a))) return t('Appointments on {d}', { d: fmtDayFull(m[1]) })
  return t(a)
}

export default function Announcements({ me }) {
  const [tpls, setTpls] = useState([])
  const [hist, setHist] = useState([])
  const [tplId, setTplId] = useState('')
  const [f, setF] = useState(blank)
  const [audience, setAudience] = useState('DATE')
  const [date, setDate] = useState(today())
  const [code, setCode] = useState('')
  const [channel, setChannel] = useState('')
  const [reach, setReach] = useState(null)
  const [when, setWhen] = useState('NOW')
  const [sendOn, setSendOn] = useState('')
  const [sendTime, setSendTime] = useState('08:00')
  const [sched, setSched] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.value })

  // HR (and anyone who is not on the desk) only reads what was sent
  const viewOnly = !['ADMIN', 'OFFICER', 'RECEPTION', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) && !me.canAnnounceSend
  const load = () => {
    api('/announcements').then(setHist).catch(() => {})
    if (viewOnly) return
    api('/announcements/templates').then(setTpls).catch(e => setErr(e.message))
    api('/announcements/scheduled').then(setSched).catch(() => {})
  }
  useEffect(load, [])
  useEffect(() => {
    setReach(null)
    if (viewOnly) return   // only read what was sent: nothing to count
    if ((audience === 'CASE' || audience === 'CASES') && code.replace(/[^A-Za-z0-9]/g, '').length < 4) return
    const h = setTimeout(() => api(`/announcements/reach?audience=${audience}${audience === 'DATE' ? '&date=' + date : audience === 'ALL' ? '' : '&code=' + encodeURIComponent(code)}`).then(setReach).catch(() => {}), 300)
    return () => clearTimeout(h)
  }, [audience, date, code])

  const pick = id => {
    setTplId(id)
    const x = tpls.find(p => String(p.id) === id)
    setF(x ? { subjectAm: x.subjectAm || '', subjectEn: x.subjectEn || '', bodyAm: x.bodyAm || '', bodyEn: x.bodyEn || '' } : blank)
  }
  const saveTpl = async () => {
    const name = await askText(t('Name for this template'), { title: t('Save as template'), minLength: 2, confirmText: t('Save') })
    if (!name) return
    try { await api('/announcements/templates', { method: 'POST', body: { name, ...f } }); notify(t('Template saved.'), 'success'); load() } catch (x) { setErr(x.message) }
  }
  const delTpl = async (x = tpls.find(p => String(p.id) === tplId)) => {
    if (!x) return
    if (!(await askConfirm(t('Delete the template “{n}”?', { n: x.name }), { title: t('Delete'), confirmText: t('Delete'), danger: true }))) return
    try { await api('/announcements/templates/' + x.id, { method: 'DELETE' }); if (String(x.id) === tplId) setTplId(''); load() } catch (e) { setErr(e.message) }
  }
  const send = async e => {
    e.preventDefault(); setErr('')
    if (!reach || reach.cases === 0) return setErr(t('No case matches. Check the date or the case number.'))
    const later = when === 'LATER'
    if (later && !sendOn) return setErr(t('Choose the day it should be sent.'))
    if (!(await askConfirm(later ? t('This message will be sent on {d} at {h}. You can cancel it before then.', { d: sendOn, h: sendTime }) : t('Send this message to {n} case(s)? It cannot be taken back.', { n: reach.cases }),
      { title: later ? t('Send it later') : t('Send the announcement'), confirmText: later ? t('Save for later') : t('Send') }))) return
    setBusy(true)
    try {
      const r = await api('/announcements/send', { method: 'POST', body: { audience, date: audience === 'DATE' ? date : null, code: audience === 'CASE' || audience === 'CASES' ? code : null, channel: channel || null, sendOn: later ? sendOn : null, sendTime: later ? sendTime : null, ...f } })
      if (r.scheduledFor) { notify(t('Saved. It will be sent on {d} at {h}.', { d: sendOn, h: sendTime }), 'success'); setWhen('NOW'); setSendOn('') }
      else notify(t('Reached {a} of {b} cases.', { a: r.reached, b: r.cases }), r.reached === r.cases ? 'success' : 'info')
      load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  return (
    <>
      <div className="head"><div><h1>{t('Announcements')}</h1><p className="muted">{t('Tell customers when something changes, for example an appointment is moved. Each person gets the message in their own language, by email first and by text as the backup.')}</p></div></div>
      {err && <div className="err">{err}</div>}
      {!viewOnly && <form className="card" onSubmit={send}>
        <h2>{t('1. Who should get it?')}</h2>
        <div className="chips">
          <button type="button" className={'chip' + (audience === 'DATE' ? ' on' : '')} onClick={() => setAudience('DATE')}>{t('Everyone with an appointment on a day')}</button>
          <button type="button" className={'chip' + (audience === 'CASE' ? ' on' : '')} onClick={() => setAudience('CASE')}>{t('One case')}</button>
          <button type="button" className={'chip' + (audience === 'CASES' ? ' on' : '')} onClick={() => setAudience('CASES')}>{t('Some cases')}</button>
          <button type="button" className={'chip' + (audience === 'ALL' ? ' on' : '')} onClick={() => setAudience('ALL')}>{t('Everyone')}</button>
        </div>
        {audience === 'DATE'
          ? <div style={{ marginTop: 10 }}><label>{t('Day of the appointments')}</label><DateInput value={date} onChange={e => setDate(e.target.value)} required style={{ maxWidth: 220 }} /></div>
          : audience === 'ALL' ? <p className="muted" style={{ margin: '10px 0 0' }}>{t('Everyone whose case is not resolved yet.')}</p>
          : audience === 'CASES' ? <div style={{ marginTop: 10 }}><label>{t('Case numbers')}</label><textarea rows={2} value={code} onChange={e => setCode(e.target.value)} placeholder="ABC-123, DEF-456" maxLength={800} /><small className="hint">{t('Separate the numbers with a comma or a space.')}</small></div>
          : <div style={{ marginTop: 10 }}><label>{t('Case number')}</label><input value={code} onChange={e => setCode(e.target.value)} placeholder="ABC-123" maxLength={20} style={{ maxWidth: 220 }} /></div>}
        <p className="muted" style={{ margin: '8px 0 0' }}>{reach == null ? '…' : reach.cases === 0 ? t(audience === 'DATE' ? 'No case matches. Nobody has an appointment on this day. Choose another day, or send to some cases or everyone.' : 'No case matches.') : t('This reaches {n} case(s).', { n: reach.cases }) + (reach.codes.length ? ' ' + reach.codes.map(dashCode).join(', ') : '')}</p>

        <h2 style={{ marginTop: 22 }}>{t('2. What should it say?')}</h2>
        <label>{t('Start from a saved text')}</label>
        <div className="row"><select value={tplId} onChange={e => pick(e.target.value)} style={{ maxWidth: 360 }}>
          <option value="">{t('Write my own')}</option>{tpls.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          {isFull(me.role) && tplId && <button type="button" className="btn ghost sm" onClick={() => delTpl()}>{t('Delete template')}</button>}</div>
        <small className="hint">{t('You can write {name}, {code} and {date}. They are filled in for each person.')}</small>
        <div className="grid" style={{ marginTop: 10 }}>
          <div><label>አማርኛ · {t('Title')}</label><input value={f.subjectAm} onChange={set('subjectAm')} maxLength={160} />
            <label>አማርኛ · {t('Message')}</label><textarea rows={5} value={f.bodyAm} onChange={set('bodyAm')} maxLength={3000} /></div>
          <div><label>English · {t('Title')}</label><input value={f.subjectEn} onChange={set('subjectEn')} maxLength={160} />
            <label>English · {t('Message')}</label><textarea rows={5} value={f.bodyEn} onChange={set('bodyEn')} maxLength={3000} /></div>
        </div>
        <small className="hint">{t('Customers who chose Amharic get the Amharic text, the others get English. If one is empty, the other is used.')}</small>

        <h2 style={{ marginTop: 22 }}>{t('3. How should it be sent?')}</h2>
        <select value={channel} onChange={e => setChannel(e.target.value)} style={{ maxWidth: 360 }}>
          <option value="">{t('As set in Settings (email first, text as backup)')}</option>
          <option value="EMAIL">{t('Email only')}</option><option value="SMS">{t('Text message only')}</option><option value="BOTH">{t('Both')}</option>
        </select>
        <h2 style={{ marginTop: 22 }}>{t('4. When should it go out?')}</h2>
        <div className="chips">
          <button type="button" className={'chip' + (when === 'NOW' ? ' on' : '')} onClick={() => setWhen('NOW')}>{t('Send now')}</button>
          <button type="button" className={'chip' + (when === 'LATER' ? ' on' : '')} onClick={() => setWhen('LATER')}>{t('Send on a later day')}</button>
        </div>
        {when === 'LATER' && <div className="row" style={{ gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <div><label>{t('Day')}</label><DateInput min={today()} value={sendOn} onChange={e => setSendOn(e.target.value)} required /></div>
          <div><label>{t('Time')}</label><input type="time" value={sendTime} onChange={e => setSendTime(e.target.value || '08:00')} /></div>
        </div>}
        {when === 'LATER' && <small className="hint">{t('Write it now, and the system sends it by itself at that time. For “Everyone”, the people are counted at the moment it is sent.')}</small>}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" disabled={busy || !reach || (reach.cases === 0 && when === 'NOW')}>{busy ? t('Sending…') : when === 'LATER' ? t('Save for later') : t('Send the announcement')}</button>
          {isFull(me.role) && <button type="button" className="btn ghost" onClick={saveTpl}>{t('Save as template')}</button>}
        </div>
      </form>}

      {!viewOnly && sched.length > 0 && <>
        <h2 style={{ margin: '22px 0 8px' }}>{t('Waiting to be sent')}</h2>
        <div className="card list">{sched.map(s => (
          <div className="row" key={s.id} style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--line)', gap: 10 }}>
            <div><b>{s.subject}</b><br /><small className="muted">{fmtDate(s.sendAt)} {new Date(s.sendAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {t(s.status === 'PENDING' ? 'Waiting' : s.status === 'SENT' ? 'Sent' : s.status === 'CANCELLED' ? 'Cancelled' : s.status === 'FAILED' ? 'Failed' : 'Sending…')}{s.result ? ' · ' + s.result : ''} · {s.createdBy}</small></div>
            {s.status === 'PENDING' && <button type="button" className="btn ghost sm" onClick={async () => { try { await api('/announcements/scheduled/' + s.id, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) } }}>{t('Cancel')}</button>}
          </div>))}</div>
      </>}

      {!viewOnly && <>
      <h2 style={{ margin: '22px 0 8px' }}>{t('Saved templates')} <span className="count">{tpls.length}</span></h2>
      {tpls.length === 0 ? <div className="card"><p className="muted">{t('No saved templates yet. Write a message above and press “Save as template”.')}</p></div> : (
        <div className="card list">{tpls.map(x => (
          <div className="row" key={x.id} style={{ justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--line)' }}>
            <div style={{ minWidth: 0 }}><b>{x.name}</b><br /><small className="muted">{x.subjectEn || x.subjectAm}</small></div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn ghost sm" onClick={() => { pick(String(x.id)); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{t('Use')}</button>
              {isFull(me.role) && <button type="button" className="btn ghost sm" onClick={() => delTpl(x)}>{t('Delete')}</button>}
            </div>
          </div>))}</div>
      )}
      </>}

      <h2 style={{ margin: '22px 0 8px' }}>{t('Sent before')}</h2>
      {hist.length === 0 ? <div className="card"><p className="muted">{t('Nothing has been sent yet.')}</p></div> : (
        <div className="card list">{hist.map(h => (
          <div className="row" key={h.id} style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--line)' }}>
            <div><b>{h.subject}</b><br /><small className="muted">{audienceText(h.audience)} · {t('Reached {a} of {b} cases.', { a: h.sentCount, b: h.casesCount })}</small></div>
            <small className="muted">{h.sentBy} · {ago(h.createdAt)}</small>
          </div>))}</div>
      )}
    </>
  )
}
