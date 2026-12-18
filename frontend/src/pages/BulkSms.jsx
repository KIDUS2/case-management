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

/** One text message to many typed phone numbers, for people who are not in the system. */
export default function BulkSms() {
  const [numbers, setNumbers] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [res, setRes] = useState(null)
  const p = parse(numbers)
  const parts = text.length > 160 ? Math.ceil(text.length / 153) : text.length ? 1 : 0

  const send = async () => {
    setErr(''); setRes(null)
    if (!(await askConfirm(t('Send this message to {n} phone numbers?', { n: p.good }), { title: t('Send the text message?'), confirmText: t('Send') }))) return
    setBusy(true)
    try { const r = await api('/bulk-sms', { method: 'POST', body: { numbers, text } }); setRes(r); if (r.failed === 0) { setNumbers(''); setText('') } }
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
          {res.invalid.length > 0 && <div>{t('Not sent, these are not phone numbers:')} {res.invalid.join(', ')}</div>}
        </div>)}
      <div className="card">
        <label>{t('Phone numbers')}</label>
        <textarea rows={8} value={numbers} onChange={e => setNumbers(e.target.value)} placeholder={'0911 22 33 44\n0922334455\n+251 91 234 5678'} style={{ fontFamily: 'ui-monospace, monospace' }} />
        <small className="hint">{t('One number per line, or separated by commas. Numbers start with 09 or 07.')} · <b>{t('{n} valid numbers', { n: p.good })}</b>
          {p.bad.length > 0 && <span style={{ color: 'var(--danger, #b23a2a)' }}> · {t('{n} not valid: {x}', { n: p.bad.length, x: p.bad.slice(0, 3).join(', ') + (p.bad.length > 3 ? '…' : '') })}</span>}
          {p.dup > 0 && <> · {t('{n} repeated', { n: p.dup })}</>}
          {p.good > MAX && <span style={{ color: 'var(--danger, #b23a2a)' }}> · {t('At most {n} numbers in one send', { n: MAX })}</span>}</small>
        <label>{t('Message')}</label>
        <textarea rows={5} value={text} maxLength={600} onChange={e => setText(e.target.value)} />
        <small className="hint">{text.length}/600 · {t('{n} text message parts per person', { n: parts })}</small>
        <div className="iact" style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy || p.good === 0 || p.good > MAX || !text.trim()} onClick={send}>{busy ? t('Sending…') : t('Send to {n} numbers', { n: p.good })}</button>
        </div>
      </div>
    </>
  )
}
