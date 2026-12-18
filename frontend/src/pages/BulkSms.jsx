import { useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askConfirm } from '../dialog.js'

const MAX = 100
/** Same rule as the server: 09… or 07… (also +2519…, 9…). */
const digits = s => s.replace(/[^0-9]/g, '')
const valid = raw => { const d = digits(raw); return (d.startsWith('251') && d.length === 12 && /[79]/.test(d[3])) || (d.startsWith('0') && d.length === 10 && /[79]/.test(d[1])) || (d.length === 9 && /^[79]/.test(d)) }
const parse = text => {
  const ok = new Set(), bad = []
  let dup = 0
  text.split(/[,;\n\r]+/).map(x => x.trim()).filter(Boolean).forEach(p => {
    if (!valid(p)) { bad.push(p); return }
    const d = digits(p), key = d.slice(-9)
    if (ok.has(key)) dup++; else ok.add(key)
  })
  return { good: ok.size, bad, dup }
}

const MAILRE = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]{2,}$/
const parseMails = text => {
  const ok = new Set(), bad = []
  let dup = 0
  text.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean).forEach(p => {
    if (!MAILRE.test(p)) { bad.push(p); return }
    if (ok.has(p.toLowerCase())) dup++; else ok.add(p.toLowerCase())
  })
  return { list: [...ok], bad, dup }
}
const MAIL_LINE = /^\s*([^\s|,;]+@[^\s|,;]+\.[^\s|,;]{2,})\s*[|\t,;]\s*(.+?)\s*$/
const parseEachMails = (lines, tpl) => {
  const items = [], bad = []
  lines.split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(l => {
    const m = MAIL_LINE.exec(l)
    if (!m) { bad.push(l.length > 24 ? l.slice(0, 24) + '…' : l); return }
    items.push({ to: m[1], text: tpl.trim() ? tpl.split('{name}').join(m[2]) : m[2] })
  })
  return { items, bad }
}

/** Personal mode: one line per person, "number | name or message". Returns the items to send and the lines that cannot be used. */
const SEP = /^\s*([+\d][\d\s-]{7,17}\d)\s*[|\t,;:]\s*(.+?)\s*$/
const parseEach = (lines, tpl) => {
  const items = [], bad = []
  lines.split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach(l => {
    const m = SEP.exec(l)
    if (!m || !valid(m[1])) { bad.push(l.length > 24 ? l.slice(0, 24) + '…' : l); return }
    items.push({ phone: m[1].trim(), text: tpl.trim() ? tpl.split('{name}').join(m[2]) : m[2] })
  })
  return { items, bad }
}

/** One text message to many typed phone numbers, for people who are not in the system. */
export default function BulkSms() {
  const [numbers, setNumbers] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const [mode, setMode] = useState('SAME')
  const [channel, setChannel] = useState('SMS')
  const [subject, setSubject] = useState('')
  const mail = channel === 'EMAIL'
  const each = mode === 'EACH'
  const p = parse(numbers)
  const pe = parseEach(numbers, text)
  const pm = parseMails(numbers)
  const pem = parseEachMails(numbers, text)
  const count = mail ? (each ? pem.items.length : pm.list.length) : each ? pe.items.length : p.good
  const MAXLEN = mail ? 5000 : 600
  const tooLong = (mail ? each && pem.items.some(i => i.text.length > MAXLEN) : each && pe.items.some(i => i.text.length > MAXLEN))
  const badList = mail ? (each ? pem.bad : pm.bad) : (each ? pe.bad : p.bad)
  const parts = text.length > 160 ? Math.ceil(text.length / 153) : text.length ? 1 : 0

  const send = async () => {
    setErr(''); setRes(null)
    if (!(await askConfirm(t(mail ? 'Send this email to {n} addresses?' : each ? 'Send {n} personal messages?' : 'Send this message to {n} phone numbers?', { n: count }), { title: t('Send the text message?'), confirmText: t('Send') }))) return
    setBusy(true)
    try { const r = await mail ? await api('/bulk-sms/email', { method: 'POST', body: { subject, items: each ? pem.items : pm.list.map(to => ({ to, text })) } }) : each ? await api('/bulk-sms/each', { method: 'POST', body: { items: pe.items } }) : await api('/bulk-sms', { method: 'POST', body: { numbers, text } }); setRes(r); if (r.failed === 0) { setNumbers(''); setText(''); setSubject('') } }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  return (
    <>
      <div className="head"><div><h1>{t('Text many people')}</h1>
        <p className="muted">{t('Send one text message to many phone numbers you type in, for example people who are not in the system. Every message is saved in Messages sent.')}</p></div></div>
      {err && <div className="err">{err}</div>}
      {res && (
        <div className={res.failed ? 'warn' : 'ok'} role="status">
          <b>{res.onlyLogged ? t('{n} messages recorded, but not sent: the text message provider is not switched on yet.', { n: res.sent }) : t('{n} messages sent.', { n: res.sent })}</b>
          {res.failed > 0 && <div>{t('{n} failed. See Messages sent for the reason.', { n: res.failed })}</div>}
          {res.duplicates > 0 && <div>{t('{n} repeated numbers were sent once.', { n: res.duplicates })}</div>}
          {res.invalid.length > 0 && <div>{mail ? t('Not sent, these are not email addresses:') : t('Not sent, these are not phone numbers:')} {res.invalid.join(', ')}</div>}
        </div>)}
      <div className="card">
        <div className="chips" style={{ marginBottom: 10 }}>
          <button type="button" className={'chip' + (!mail ? ' on' : '')} onClick={() => setChannel('SMS')}>{t('Text message (SMS)')}</button>
          <button type="button" className={'chip' + (mail ? ' on' : '')} onClick={() => setChannel('EMAIL')}>{t('Email')}</button>
        </div>
        <div className="chips" style={{ marginBottom: 10 }}>
          <button type="button" className={'chip' + (!each ? ' on' : '')} onClick={() => setMode('SAME')}>{t('Same message for everyone')}</button>
          <button type="button" className={'chip' + (each ? ' on' : '')} onClick={() => setMode('EACH')}>{t('A different message for each person')}</button>
        </div>
        {each && <p className="muted">{mail ? t('Write one person per line: the email address, then a bar |, then the name. In the message below write {name} where the name should go, for example: Dear {name}, … . If you leave the message empty, what you write after the bar is sent as the whole message.') : t('Write one person per line: the phone number, then a bar |, then the name. In the message below write {name} where the name should go, for example: Dear {name}, … . If you leave the message empty, what you write after the bar is sent as the whole message.')}</p>}
        {mail && <><label>{t('Subject')}</label><input value={subject} maxLength={150} required onChange={e => setSubject(e.target.value)} /></>}
        <label>{mail ? (each ? t('Email address | name or message') : t('Email addresses')) : (each ? t('Phone number | name or message') : t('Phone numbers'))}</label>
        <textarea rows={8} value={numbers} onChange={e => setNumbers(e.target.value)} placeholder={mail ? (each ? 'abebe@example.com | Abebe\nkebede@example.com | Kebede' : 'abebe@example.com\nkebede@example.com') : each ? '0911 22 33 44 | Abebe\n0922334455 | Kebede' : '0911 22 33 44\n0922334455\n+251 91 234 5678'} style={{ fontFamily: 'ui-monospace, monospace' }} />
        <small className="hint">
          {!each && <>{mail ? t('One address per line, or separated by commas.') : t('One number per line, or separated by commas. Numbers start with 09 or 07.')} · </>}
          <b>{each ? t('{n} messages ready', { n: count }) : mail ? t('{n} valid addresses', { n: count }) : t('{n} valid numbers', { n: count })}</b>
          {badList.length > 0 && <span style={{ color: 'var(--danger, #b23a2a)' }}> · {t('{n} not valid: {x}', { n: badList.length, x: badList.slice(0, 3).join(', ') + (badList.length > 3 ? '…' : '') })}</span>}
          {!each && !mail && p.dup > 0 && <> · {t('{n} repeated', { n: p.dup })}</>}
          {!each && mail && pm.dup > 0 && <> · {t('{n} repeated', { n: pm.dup })}</>}
          {count > MAX && <span style={{ color: 'var(--danger, #b23a2a)' }}> · {t('At most {n} numbers in one send', { n: MAX })}</span>}
          {tooLong && <span style={{ color: 'var(--danger, #b23a2a)' }}> · {t('A message is too long')}</span>}
        </small>
        <label>{each ? t('Message with {name} (optional)') : t('Message')}</label>
        <textarea rows={mail ? 8 : 5} value={text} maxLength={MAXLEN} onChange={e => setText(e.target.value)} />
        <small className="hint">{text.length}/{MAXLEN}{!mail && <> · {t('{n} text message parts per person', { n: parts })}</>}</small>
        <div className="iact" style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy || count === 0 || count > MAX || tooLong || (mail && !subject.trim()) || (!each && !text.trim())} onClick={send}>{busy ? t('Sending…') : t('Send to {n} numbers', { n: count })}</button>
        </div>
      </div>
    </>
  )
}
