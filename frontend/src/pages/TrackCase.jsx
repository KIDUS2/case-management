import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { api } from '../api.js'
import { t } from '../i18n.js'
import Journey from '../components/Journey.jsx'
import Prefs from '../components/Prefs.jsx'
import { CATEGORY, fmtCode, fmtDay } from '../ui.js'

// Where the case is, in the words a church member would use. Each stage says what is happening and what (if anything) they must do.
const HEAD = {
  PENDING: { stage: 0, icon: '', tone: 'wait', title: 'We have received your case', text: 'It is waiting for the diocese to look at it. You do not need to do anything now.' },
  OPEN: { stage: 1, icon: '', tone: 'wait', title: 'The diocese is looking at your case', text: 'We will send your case to the right department. You do not need to do anything now.' },
  REFERRED: { stage: 2, icon: '', tone: 'work', title: 'Your case is being handled', text: 'It is with the department that can solve it. Check here again later to see how it is going.' },
  COURT: { stage: 2, icon: '', tone: 'work', title: 'Your case is in the court process', text: 'This part takes longer. Check here again later to see how it is going.' },
  RESOLVED: { stage: 3, icon: '', tone: 'done', title: 'Your case is finished', text: 'Everything has been solved. If something is still wrong, please visit the diocese office with your case number.' },
}
const LINE = { REFERRED: ['', 'With a department'], COURT: ['', 'In court'], RESOLVED: ['', 'Finished'], OPEN: ['', 'Being looked at'] }

const STEP = {
  REGISTERED: ['', 'Your case was registered'], REFERRED: ['', 'Your case was sent to a department'], COURT: ['', 'Your case moved to the court process'],
  REVIEW: ['', 'A committee is looking into your case'], RESOLVED: ['', 'A part of your case was finished'], APPOINTMENT: ['', 'An appointment was set for you'],
}
const NEXT = { PENDING: 'Next: the diocese reads your case.', OPEN: 'Next: your case is sent to the right department.', REFERRED: 'Next: the department works on it and finishes it.', COURT: 'Next: the court process continues. This can take time.', RESOLVED: '' }
const when = iso => fmtDay(String(iso).slice(0, 10))

function Result({ c }) {
  const h = HEAD[c.awaitingReview ? 'PENDING' : c.status] || HEAD.OPEN
  return (
    <article className={'tres ' + h.tone}>
      <header>
        <span className="tico" aria-hidden="true">{h.icon}</span>
        <div>
          <small>{t('Case number')} <b className="tcode">{fmtCode(c.code)}</b></small>
          <h2>{t(h.title)}</h2>
        </div>
      </header>
      <p className="tlead">{t(h.text)}</p>
      <Journey stage={h.stage} />
      {c.appointmentDate && (
        <div className="tappt"><span></span><div><small>{t('Please come to the diocese office')}</small><b>{fmtDay(c.appointmentDate)}</b><small>{t('Your turn number: {n}', { n: c.appointmentSpot })}</small></div></div>
      )}
      <dl className="tfacts">
        {c.registeredAt && <div><dt>{t('Registered')}</dt><dd>{when(c.registeredAt)}</dd></div>}
        {c.updatedAt && <div><dt>{t('Last update')}</dt><dd>{when(c.updatedAt)}</dd></div>}
        {NEXT[c.awaitingReview ? 'PENDING' : c.status] && <div className="wide"><dt>{t('What happens next')}</dt><dd>{t(NEXT[c.awaitingReview ? 'PENDING' : c.status]).replace(/^(Next|ቀጣይ)[:፦]\s*/, '')}</dd></div>}
      </dl>
      {c.lines.length > 0 && !c.awaitingReview && (
        <section>
          <h3>{t('{a} of {b} finished', { a: c.resolved, b: c.issues })}</h3>
          <ul className="tlines">
            {c.lines.map((l, i) => { const [icon, label] = LINE[l.status] || ['•', l.status]; return <li key={i}><span>{icon}</span><b>{CATEGORY[l.category]?.label || l.category}</b><em>{t(label)}</em></li> })}
          </ul>
        </section>
      )}
      {(c.timeline || []).length > 0 && (
        <section>
          <h3>{t('What has happened so far')}</h3>
          <ol className="thist">
            {c.timeline.map((s, i) => { const [icon, label] = STEP[s.kind] || ['•', s.kind]; return <li key={i}><span aria-hidden="true">{icon}</span><div><b>{t(label)}</b><small>{when(s.at)}</small></div></li> })}
          </ol>
        </section>
      )}
      {c.telegramUrl && <TelegramQr url={c.telegramUrl} />}
      <p className="tnote">{t('Questions? Visit the diocese office with your case number.')}</p>
    </article>
  )
}

/** After the person has proved the case is theirs: a QR to follow it in Telegram, and a button for phones that have Telegram. */
function TelegramQr({ url }) {
  const [qr, setQr] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 360 }).then(setQr).catch(() => {}) }, [url])
  return (
    <section className="ttg" style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
      {qr && <img src={qr} alt={t('QR code for Telegram')} width={150} height={150} style={{ borderRadius: 6, background: '#fff' }} />}
      <div style={{ flex: 1, minWidth: 200 }}>
        <h3 style={{ margin: '0 0 4px' }}>{t('Follow your case in Telegram')}</h3>
        <p className="muted" style={{ margin: '0 0 8px' }}>{t('Scan this code with your phone, or press the button if Telegram is on this phone, then press Start. We will tell you every time your case moves, and you can get your code there if a text or email does not reach you.')}</p>
        <a className="btn sm" href={url} target="_blank" rel="noreferrer">{t('Open in Telegram')}</a>
      </div>
    </section>
  )
}

const mmss = sec => String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0')

/**
 * A church member checks their case without signing in: case number + the email or phone on the case, then a
 * one-time code sent to that contact. The case is shown for a limited time (set by the administrator).
 */
export default function TrackCase({ onBack }) {
  const [step, setStep] = useState('ask') // ask | code | result | over
  const [code, setCode] = useState('')
  const [contact, setContact] = useState('')
  const [otp, setOtp] = useState('')
  const [valid, setValid] = useState(10)
  const [res, setRes] = useState(null)
  const [left, setLeft] = useState(0)
  const [wait, setWait] = useState(0)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [viaTg, setViaTg] = useState(false)
  const tick = useRef(null)

  // the time left to look at the case: when it is over the page closes
  useEffect(() => {
    if (step !== 'result' || !res) return
    const end = Date.parse(res.expiresAt)
    const update = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s); if (s <= 0) { setRes(null); setStep('over') } }
    update(); tick.current = setInterval(update, 1000)
    const refresh = setInterval(() => {
      api('/public/status/view', { method: 'POST', body: { token: res.token } }).then(r => setRes(x => (x ? { ...r } : x))).catch(() => { setRes(null); setStep('over') })
    }, 60000)
    return () => { clearInterval(tick.current); clearInterval(refresh) }
  }, [step, res?.token]) // eslint-disable-line react-hooks/exhaustive-deps

  // the wait before another code can be asked for
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(id) }, [wait])

  const askTelegram = async e => {
    e?.preventDefault(); setErr('')
    if (!code.trim()) { setErr(t('Please enter your case number first.')); return }
    setBusy(true)
    try { const r = await api('/public/status/telegram-code', { method: 'POST', body: { code: code.trim() } }); setValid(r.validMinutes); setOtp(''); setViaTg(true); setStep('code'); setWait(60) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const ask = async e => {
    if (viaTg && step === 'code') return askTelegram(e)
    e?.preventDefault(); setErr('')
    if (!code.trim() || !contact.trim()) { setErr(t('Please enter your case number and your email or phone number.')); return }
    setBusy(true)
    try { const r = await api('/public/status/code', { method: 'POST', body: { code: code.trim(), contact: contact.trim() } }); setValid(r.validMinutes); setOtp(''); setViaTg(false); setStep('code'); setWait(60) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const verify = async e => {
    e.preventDefault(); setErr('')
    if (!/^\d{6}$/.test(otp)) { setErr(t('Please type the 6 digits of the code.')); return }
    setBusy(true)
    try { setRes(await api('/public/status/verify', { method: 'POST', body: { code: code.trim(), contact: viaTg ? 'telegram' : contact.trim(), otp } })); setStep('result') }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const reset = () => { setViaTg(false); setStep('ask'); setRes(null); setOtp(''); setCode(''); setContact(''); setErr('') }

  return (
    <div className="center loginhero trackpage">
      <div className="loginprefs"><Prefs /></div>
      <button className="loginback" onClick={onBack}>← {t('Home')}</button>
      <div className="trackwrap">
        {step === 'ask' && (
          <div className="card login track">
            <img className="tlogo" src="/logo.png" alt="" />
            <h1>{t('Check my case')}</h1>
            <p className="muted">{t('Type your case number and the email or phone number you gave us. We will send you a code to make sure it is you.')}</p>
            <form onSubmit={ask}>
              <label className="ccd-field" htmlFor="tc"><span>{t('Case number')}</span>
              <input className="ccd-in" id="tc" value={code} onChange={e => setCode(e.target.value.toUpperCase())} autoFocus placeholder="K7M-2QX" autoCapitalize="characters" autoComplete="off" maxLength={12} /></label>
              <label className="ccd-field" htmlFor="tp"><span>{t('Email or phone number')}</span>
              <input className="ccd-in" id="tp" value={contact} onChange={e => setContact(e.target.value)} autoComplete="email" placeholder={t('name@example.com or 0912 34 56 78')} maxLength={120} /></label>
              {err && <div className="ccd-note bad" role="alert"><div>{err}</div></div>}
              <button className="ccd-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 16 }} disabled={busy} aria-busy={busy}>{busy ? t('Sending…') : t('Send me a code')}</button>
              <div className="otplinks"><button type="button" className="linkbtn" disabled={busy} onClick={askTelegram}>{t('I got no text or email: send the code to my Telegram')}</button></div>
            </form>
          </div>
        )}

        {step === 'code' && (
          <div className="card login track">
            <img className="tlogo" src="/logo.png" alt="" />
            <h1>{t('Enter the code')}</h1>
            <p className="muted">{viaTg ? t('If this case follows Telegram, we have sent a 6-digit code to your Telegram. It works for {n} minutes. If nothing came, you did not scan the QR code at the office yet: visit the office, or use your email or phone.', { n: valid }) : t('If the details match a case, we have sent a 6-digit code to that email or phone. It works for {n} minutes.', { n: valid })}</p>
            <form onSubmit={verify}>
              <label className="ccd-field" htmlFor="to"><span>{t('Code')}</span>
              <input id="to" className="ccd-in otpin" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={6} /></label>
              {err && <div className="ccd-note bad" role="alert"><div>{err}</div></div>}
              <button className="ccd-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 16 }} disabled={busy} aria-busy={busy}>{busy ? t('Checking…') : t('Show my case')}</button>
            </form>
            <div className="otplinks">
              <button type="button" className="linkbtn" disabled={wait > 0 || busy} onClick={ask}>{wait > 0 ? t('Send a new code in {s}s', { s: wait }) : t('Send a new code')}</button>
              <button type="button" className="linkbtn" onClick={() => { setStep('ask'); setErr('') }}>← {t('Change the details')}</button>
            </div>
          </div>
        )}

        {step === 'result' && res && (
          <div className="tresults" aria-live="polite">
            <div className="tclock"><span>{t('This page closes in')} <b>{mmss(left)}</b></span><button type="button" className="btn ghost sm" onClick={reset}>{t('Close')}</button></div>
            <Result c={res.status} />
          </div>
        )}

        {step === 'over' && (
          <div className="card login track">
            <img className="tlogo" src="/logo.png" alt="" />
            <h1>{t('Time is over')}</h1>
            <p className="muted">{t('To keep your case private, this page has closed. You can check again with a new code.')}</p>
            <button className="ccd-btn" onClick={reset}>{t('Check again')}</button>
          </div>
        )}
      </div>
    </div>
  )
}
