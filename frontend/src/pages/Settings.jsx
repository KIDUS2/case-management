import { useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askConfirm } from '../dialog.js'
import { applyOptions, FLOW, ROLES } from '../ui.js'
import { setLogo } from '../brand.js'
import BackupCard from '../components/BackupCard.jsx'

/** One editable list: add a new entry, rename it, give it an Amharic name, switch it off or delete it. */
export function ListEditor({ title, hint, list, kind, withIcon, onChange, setErr, setOk }) {
  const [form, setForm] = useState({ label: '', labelAm: '', icon: '' })
  const [edit, setEdit] = useState(null)

  const run = async fn => {
    setErr(''); setOk('')
    try { await fn(); await onChange() } catch (x) { setErr(x.message) }
  }
  const add = e => {
    e.preventDefault()
    run(async () => { await api('/options/' + kind, { method: 'POST', body: form }); setForm({ label: '', labelAm: '', icon: '' }); setOk(t('Added. It now shows in every list.')) })
  }
  const save = o => run(async () => { await api('/options/item/' + o.id, { method: 'PUT', body: edit }); setEdit(null); setOk(t('Saved')) })
  const toggle = o => run(() => api('/options/item/' + o.id, { method: 'PUT', body: { active: !o.active } }))
  const del = async o => {
    if (!(await askConfirm(t('Delete “{n}”?', { n: o.label }), { confirmText: t('Delete'), danger: true }))) return
    run(() => api('/options/item/' + o.id, { method: 'DELETE' }))
  }

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="hint">{hint}</p>
      <form className="setadd" onSubmit={add}>
        {withIcon && <input className="ico" value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} placeholder="" maxLength={4} aria-label="Icon" />}
        <input value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder={t('Name in English')} required maxLength={120} />
        <input value={form.labelAm} onChange={e => setForm({ ...form, labelAm: e.target.value })} placeholder={t('Name in Amharic (optional)')} maxLength={120} />
        <button className="btn sm">{t('Add')}</button>
      </form>
      <div className="list">
        {list.map(o => (
          <div className={'row' + (o.active ? '' : ' off')} key={o.id} style={{ flexWrap: 'wrap' }}>
            {edit?.id === o.id ? (
              <>
                {withIcon && <input className="ico" value={edit.icon} onChange={e => setEdit({ ...edit, icon: e.target.value })} maxLength={4} aria-label="Icon" />}
                <input style={{ flex: '1 1 160px' }} value={edit.label} onChange={e => setEdit({ ...edit, label: e.target.value })} maxLength={120} />
                <input style={{ flex: '1 1 160px' }} value={edit.labelAm} onChange={e => setEdit({ ...edit, labelAm: e.target.value })} placeholder={t('Name in Amharic (optional)')} maxLength={120} />
                <button className="btn sm" style={{ margin: 0 }} onClick={() => save(o)}>{t('Save')}</button>
                <button className="btn ghost sm" onClick={() => setEdit(null)}>{t('Cancel')}</button>
              </>
            ) : (
              <>
                {withIcon && <div className="avatar sm">{o.icon}</div>}
                <div className="grow">
                  <b>{o.label}</b>
                  <small>{o.labelAm ? o.labelAm + ' · ' : ''}{t('used {n} times', { n: o.inUse })}{o.active ? '' : ' · ' + t('switched off')}{o.system ? ' · ' + t('built in') : ''}</small>
                </div>
                <button className="btn ghost sm" onClick={() => setEdit({ id: o.id, label: o.label, labelAm: o.labelAm || '', icon: o.icon || '' })}>{t('Edit')}</button>
                {!o.system && <button className="btn ghost sm" onClick={() => toggle(o)}>{o.active ? t('Switch off') : t('Switch on')}</button>}
                {!o.system && <button className="btn ghost sm" onClick={() => del(o)}><Icon name="trash" /></button>}
              </>
            )}
          </div>
        ))}
        {list.length === 0 && <p className="muted">{t('Nothing here yet.')}</p>}
      </div>
    </div>
  )
}

const WEEK = [['MON', 'Mon'], ['TUE', 'Tue'], ['WED', 'Wed'], ['THU', 'Thu'], ['FRI', 'Fri'], ['SAT', 'Sat'], ['SUN', 'Sun']]

/** How many appointment spots each day has, which days we work, and the language of the text message. */
function AppointmentSettings({ setErr, setOk, part }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [testTo, setTestTo] = useState('')
  const [testRes, setTestRes] = useState(null)
  const [testBusy, setTestBusy] = useState(false)
  const sendTest = async () => {
    setTestBusy(true); setTestRes(null)
    try { setTestRes(await api('/appointments/settings/test-email', { method: 'POST', body: { to: testTo.trim() } })) } catch (x) { setTestRes({ ok: 'false', message: x.message }) } finally { setTestBusy(false) }
  }
  useEffect(() => { api('/appointments/settings').then(setF).catch(e => setErr(e.message)) }, [])
  if (!f) return null
  const toggle = d => setF({ ...f, openDays: f.openDays.includes(d) ? f.openDays.filter(x => x !== d) : [...f.openDays, d] })
  const save = async e => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    try { setF(await api('/appointments/settings', { method: 'PUT', body: { capacity: Number(f.capacity), openDays: f.openDays, smsLanguage: f.smsLanguage, notifyChannel: f.notifyChannel || 'EMAIL', notifyFallback: f.notifyFallback !== false, publicUrl: (f.publicUrl || '').trim(), otpMinutes: Number(f.otpMinutes) || 10, viewMinutes: Number(f.viewMinutes) || 15 } })); setOk(t('Saved')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="card apset" onSubmit={save}>
      {part === 'appointments' && <>
      <h2>{t('Appointment days and spots')}</h2>
      <p className="hint">{t('Each day has a fixed number of spots. When they are all taken, nobody else can be booked on that day.')}</p>
      <label>{t('Spots per day')}</label>
      <input type="number" min={1} max={500} value={f.capacity} onChange={e => setF({ ...f, capacity: e.target.value })} required style={{ maxWidth: 140 }} />
      <label>{t('Days we give appointments')}</label>
      <div className="chips">{WEEK.map(([k, v]) => <button type="button" key={k} className={'chip' + (f.openDays.includes(k) ? ' on' : '')} onClick={() => toggle(k)}>{t(v)}</button>)}</div>
      </>}
      {part === 'messages' && <>
      <h2>{t('Messages to customers')}</h2>
      <label>{t('Default message language (when the customer did not choose)')}</label>
      <select value={f.smsLanguage === 'EN' ? 'EN' : 'AM'} onChange={e => setF({ ...f, smsLanguage: e.target.value })} style={{ maxWidth: 260 }}>
        <option value="AM">አማርኛ (Amharic)</option><option value="EN">English</option>
      </select>
      <label>{t('Web address of this app (put in the messages)')}</label>
      <input type="url" value={f.publicUrl || ''} onChange={e => setF({ ...f, publicUrl: e.target.value })} placeholder="https://church-case-desk.vercel.app" maxLength={200} />
      <small className="hint">{t('The messages then tell the person where to follow their case. Leave it empty to send no link.')}</small>
      <h3 style={{ margin: '18px 0 0' }}>{t('Check that email works')}</h3>
      <small className="hint">{t('Sends one test email and shows the exact reason if it fails.')}</small>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <input type="email" value={testTo} onChange={e => setTestTo(e.target.value)} placeholder="name@example.com" maxLength={120} style={{ maxWidth: 280 }} />
        <button type="button" className="btn ghost sm" disabled={!testTo.trim() || testBusy} onClick={sendTest}>{testBusy ? t('Sending…') : t('Send a test email')}</button>
      </div>
      {testRes && <div className={'ccd-note ' + (testRes.ok === 'true' ? 'ok' : 'bad')} role="status"><div>{testRes.message}</div></div>}
      <h3 style={{ margin: '18px 0 0' }}>{t('Customers checking their case')}</h3>
      <small className="hint">{t('A customer enters the case number and their email or phone, then a one-time code that we send to the contact on the case.')}</small>
      <div className="grid">
        <div><label>{t('The code works for (minutes)')}</label><input type="number" min={1} max={60} value={f.otpMinutes ?? 10} onChange={e => setF({ ...f, otpMinutes: e.target.value })} /></div>
        <div><label>{t('The case stays visible for (minutes)')}</label><input type="number" min={1} max={240} value={f.viewMinutes ?? 15} onChange={e => setF({ ...f, viewMinutes: e.target.value })} /></div>
      </div>
      <label>{t('Send the case number first by')}</label>
      <div className="chips">{[['EMAIL', '' + t('Email')], ['SMS', '' + t('Text message')], ['BOTH', t('Text message and email')]].map(([k, v]) =>
        <button type="button" key={k} className={'chip' + ((f.notifyChannel || 'EMAIL') === k ? ' on' : '')} onClick={() => setF({ ...f, notifyChannel: k })}>{v}</button>)}</div>
      {(f.notifyChannel || 'EMAIL') !== 'BOTH' && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={f.notifyFallback !== false} onChange={e => setF({ ...f, notifyFallback: e.target.checked })} />
          {' '}{t('If that is not possible, use the other way')}
        </label>)}
      <small className="hint">{t('Not possible means the person gave no email or phone number for it, or sending failed. Staff can always send it again by either way from the case.')}</small>
      <div className={'banner' + (f.emailMode === 'smtp' ? '' : ' warn')} style={{ marginTop: 12 }}>
        {f.emailMode === 'smtp' ? '' + t('Emails are sent through the mail server.') : '' + t('Emails are not sent yet: they are only written to the server log. Ask the developer to set up the mail server (MAIL_MODE=smtp) in the server settings.')}
      </div>
      <div className={'banner' + (f.smsMode === 'http' ? '' : ' warn')} style={{ marginTop: 12 }}>
        {f.smsMode === 'http' ? '' + t('Text messages are sent through the SMS provider.') : '' + t('Text messages are not sent yet: they are only written to the server log. Ask the developer to switch on the SMS provider (Ethio Telecom) in the server settings.')}
      </div>
      </>}
      <div className="iact"><button className="btn" disabled={busy || f.openDays.length === 0}>{busy ? t('Saving…') : t('Save')}</button></div>
    </form>
  )
}

/** How much time each type of case takes (1 light … 10 very heavy). Heavier cases are served first in a department. */
function WeightSettings({ setErr, setOk }) {
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/settings/weights').then(setRows).catch(e => setErr(e.message)) }, [])
  if (!rows) return null
  const save = async e => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    try { setRows(await api('/settings/weights', { method: 'PUT', body: Object.fromEntries(rows.map(r => [r.code, Number(r.weight)])) })); setOk(t('Saved')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="card apset" onSubmit={save}>
      <h2>{t('Weight of each type of case')}</h2>
      <p className="hint">{t('The weight says how much time a case takes: 1 is light, 10 is very heavy. In a department, heavier cases are served first, then the rest in the order they arrived. You can change the weight of one case on the case itself.')}</p>
      <div className="weights">
        {rows.map((r, k) => (
          <label className="wrow" key={r.code}><span>{r.label}</span>
            <input type="number" min={1} max={10} value={r.weight} onChange={e => setRows(rows.map((x, j) => (j === k ? { ...x, weight: e.target.value } : x)))} required />
          </label>
        ))}
      </div>
      <div className="iact"><button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Save')}</button></div>
    </form>
  )
}

/** The dropdown lists used across the app. A change here shows up in every form and report. */
/** The logo shown on the sign-in page, the sidebar and the home page. Pictures are made small here before they are sent. */
function LogoSettings({ setErr, setOk }) {
  const [busy, setBusy] = useState(false)
  const shrink = file => new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, 320 / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error(t('Please choose a picture file')))
    img.src = URL.createObjectURL(file)
  })
  const pick = async e => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setOk(''); setBusy(true)
    try { setLogo(await api('/brand/logo', { method: 'PUT', body: { dataUrl: await shrink(f) } })); setOk(t('Logo changed. It shows everywhere now.')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const reset = async () => {
    setErr(''); setOk(''); setBusy(true)
    try { setLogo(await api('/brand/logo', { method: 'DELETE' })); setOk(t('The original logo is back.')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="card">
      <h2>{t('Logo')}</h2>
      <p className="hint">{t('Shown on the sign-in page, the home page and the left menu. Use a square PNG, JPG or WebP picture.')}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <img src="/logo.png" alt="" style={{ width: 96, height: 96, objectFit: 'contain', borderRadius: 12, background: '#fff', border: '1px solid var(--line)' }} />
        <label className="btn ghost" style={{ cursor: 'pointer', margin: 0 }}>{busy ? t('Saving…') : t('Choose a new logo')}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} style={{ display: 'none' }} /></label>
        <button type="button" className="btn ghost" style={{ margin: 0 }} onClick={reset} disabled={busy}>{t('Use the original logo')}</button>
      </div>
    </div>
  )
}

/** The system name and organisation shown on the sign-in page, the home page, the left menu and the browser tab. */
function NameSettings({ setErr, setOk }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { fetch('/api/public/brand').then(r => r.json()).then(d => setF({ name: d.name, nameAm: d.nameAm, org: d.org, orgAm: d.orgAm })).catch(() => {}) }, [])
  if (!f) return null
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const save = async e => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    try { setLogo(await api('/brand/names', { method: 'PUT', body: f })); setOk(t('Name saved. It shows everywhere now.')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="card" onSubmit={save}>
      <h2>{t('System name')}</h2>
      <p className="hint">{t('Shown on the sign-in page, the home page, the left menu and the browser tab. Leave a box empty to use the original name.')}</p>
      <div className="grid2">
        <label className="ccd-field"><span>{t('System name (English)')}</span><input className="ccd-in" maxLength={120} value={f.name} onChange={set('name')} /></label>
        <label className="ccd-field"><span>{t('System name (Amharic)')}</span><input className="ccd-in" maxLength={120} value={f.nameAm} onChange={set('nameAm')} /></label>
        <label className="ccd-field"><span>{t('Organisation (English)')}</span><input className="ccd-in" maxLength={120} value={f.org} onChange={set('org')} /></label>
        <label className="ccd-field"><span>{t('Organisation (Amharic)')}</span><input className="ccd-in" maxLength={120} value={f.orgAm} onChange={set('orgAm')} /></label>
      </div>
      <button className="btn" style={{ marginTop: 12 }} disabled={busy}>{busy ? t('Saving…') : t('Save name')}</button>
    </form>
  )
}

/** Optional: church income and the share sent to the diocese. Off until switched on here. */
function ContributionSettings({ setErr, setOk }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/contributions/settings').then(setF).catch(e => setErr(e.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null
  const save = async e => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    try { setF(await api('/contributions/settings', { method: 'PUT', body: { enabled: !!f.enabled, percent: Number(f.percent), route: f.route } })); setOk(t('Saved. Reload the page to see the menu change.')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="card apset" onSubmit={save}>
      <h2>{t('Church income and the share for the diocese')}</h2>
      <p className="hint">{t('Optional. When it is on, churches record what they earn and the share below is worked out for each church. Leave it off until you need it; nothing else changes.')}</p>
      <label className="xf-self"><input type="checkbox" checked={!!f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} /> {t('Switch this feature on')}</label>
      <label>{t('Share of income sent to the diocese (%)')}</label>
      <input type="number" min={0} max={100} step="0.5" value={f.percent} onChange={e => setF({ ...f, percent: e.target.value })} required style={{ maxWidth: 140 }} />
      <label>{t('Where the share is paid')}</label>
      <div className="chips">
        <button type="button" className={'chip' + (f.route === 'DIRECT' ? ' on' : '')} onClick={() => setF({ ...f, route: 'DIRECT' })}>{t('Directly to the diocese')}</button>
        <button type="button" className={'chip' + (f.route === 'VIA_SUBCITY' ? ' on' : '')} onClick={() => setF({ ...f, route: 'VIA_SUBCITY' })}>{t('Through the sub-city')}</button>
      </div>
      <div className="iact"><button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Save')}</button></div>
    </form>
  )
}

/** Optional: ID card fees and how they are paid. Off until switched on here. */
function IdPaySettings({ setErr, setOk }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/idcard/settings').then(setF).catch(e => setErr(e.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null
  const save = async e => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true)
    try { setF(await api('/idcard/settings', { method: 'PUT', body: { enabled: !!f.enabled, feeFirst: Number(f.feeFirst), feeRenewal: Number(f.feeRenewal), feeReplacement: Number(f.feeReplacement), payTo: f.payTo || '', officerCovers: !!f.officerCovers } })); setOk(t('Saved. Reload the page to see the menu change.')) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const fee = (k, label) => <div><label>{t(label)}</label><input type="number" min={0} step="0.01" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} required /></div>
  return (
    <form className="card apset" onSubmit={save}>
      <h2>{t('ID card fees and payment')}</h2>
      <p className="hint">{t('Optional. When it is on, an ID card is issued only after its fee is paid (cash, mobile banking or bank transfer) and the office has confirmed the payment reference. Cards already issued stay free to print again. Leave it off until you need it.')}</p>
      <label className="xf-self"><input type="checkbox" checked={!!f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} /> {t('Switch this feature on')}</label>
      <label className="xf-self"><input type="checkbox" checked={!!f.officerCovers} onChange={e => setF({ ...f, officerCovers: e.target.checked })} /> {t('The cashier is away: officers may take payments')}</label>
      <p className="hint">{t('Switch this on only for the days the cashier is not there, and off again afterwards. Each payment shows who took it.')}</p>
      <div className="xf-grid">{fee('feeFirst', 'Fee for the first card (Birr)')}{fee('feeRenewal', 'Fee for a renewal (Birr)')}{fee('feeReplacement', 'Fee for a replacement (Birr)')}</div>
      <label>{t('Where to pay (shown on every bill)')}</label>
      <textarea rows={3} maxLength={600} value={f.payTo || ''} onChange={e => setF({ ...f, payTo: e.target.value })} placeholder={t('Bank name, account name and number, mobile banking number…')} />
      <div className="iact"><button className="btn" disabled={busy}>{busy ? t('Saving…') : t('Save')}</button></div>
    </form>
  )
}

function RoutingSettings({ setErr, setOk }) {
  const [on, setOn] = useState(null)
  const [final, setFinal] = useState(true)
  useEffect(() => { api('/case-routing').then(r => { setOn(r.receptionDirect); setFinal(r.seraFinal) }).catch(e => setErr(e.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (on === null) return null
  const change = async v => {
    setErr(''); setOk('')
    try { const r = await api('/case-routing', { method: 'PUT', body: { receptionDirect: v } }); setOn(r.receptionDirect); setOk(t('Saved.')) } catch (x) { setErr(x.message) }
  }
  const changeFinal = async v => {
    setErr(''); setOk('')
    try { const r = await api('/case-routing', { method: 'PUT', body: { seraFinal: v } }); setFinal(r.seraFinal); FLOW.seraFinal = !!r.seraFinal; setOk(t('Saved.')) } catch (x) { setErr(x.message) }
  }
  return (
    <div className="card apset">
      <h2>{t('Who sends an issue to a department')}</h2>
      <label className="xf-self"><input type="checkbox" checked={final} onChange={e => changeFinal(e.target.checked)} /> {t('Sera Askiyajie decides every case')}</label>
      <p className="hint">{final ? t('On: every case goes to Sera Askiyajie, who chooses the department. Departments prepare the work and tell Sera Askiyajie; she closes the case. Papas is not used.') : t('Off: departments can close their own issues and pass them up to Sera Askiyajie and Papas.')}</p>
      <label className="xf-self"><input type="checkbox" checked={on} disabled={final} onChange={e => change(e.target.checked)} /> {t('Reception can send an issue to a department directly')}</label>
      <p className="hint">{on ? t('On: the reception desk chooses the department and the issue goes there at once.') : t('Off: when reception sends an issue, it goes to Sera Askiyajie, who chooses the department.')}</p>
    </div>
  )
}

/** Telegram: what is set up on the server, and the button that tells Telegram where to send messages. */
function TelegramSettings({ setErr, setOk }) {
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => api('/telegram/status').then(setSt).catch(() => setSt(false))
  useEffect(() => { load() }, [])
  if (st === null || st === false) return null
  const connect = async () => {
    setErr(''); setOk(''); setBusy(true)
    try { const r = await api('/telegram/connect', { method: 'POST' }); setOk(r.message); await load() } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const row = (done, label) => <li style={{ listStyle: 'none' }}>{done ? '✔' : '○'} {t(label)}</li>
  const ready = st.token && st.username && st.secret && st.publicUrl
  return (
    <div className="card apset">
      <h2>{t('Telegram')}</h2>
      <p className="hint">{t('People follow their case in Telegram by scanning a QR code at the office. The values below are set only on the hosting page, never here.')}</p>
      <ul style={{ margin: '6px 0 10px', padding: 0 }}>
        {row(st.token, 'Bot token (TELEGRAM_BOT_TOKEN)')}
        {row(st.username, 'Bot name (TELEGRAM_BOT_USERNAME)')}
        {row(st.secret, 'Webhook secret (TELEGRAM_WEBHOOK_SECRET)')}
        {row(st.publicUrl, 'Public address of the app (PUBLIC_URL)')}
      </ul>
      {st.bot && <p className="hint">{t('Bot')}: {st.bot}</p>}
      {st.connected
        ? <p className="okmsg" style={{ fontWeight: 600, padding: '8px 12px', borderRadius: 10 }}>✔ {t('Telegram is connected. People can follow their case.')}</p>
        : ready && <p className="hint" style={{ fontWeight: 600 }}>○ {t('Not connected yet. Press Connect Telegram.')}</p>}
      {st.problem && <p className="err" style={{ padding: '8px 12px', borderRadius: 10 }}>{t('Telegram reported a problem')}: {st.problem}</p>}
      <button type="button" className={st.connected ? 'btn ghost' : 'btn'} disabled={!ready || busy} onClick={connect}>{busy ? t('Connecting…') : st.connected ? t('Reconnect') : t('Connect Telegram')}</button>
      {!ready && <p className="hint">{t('Set the missing values on the hosting page, then press Connect Telegram.')}</p>}
    </div>
  )
}

/** The administrator ticks which pages each role sees in the menu. A page that is not ticked is hidden from that role. */
function AccessSettings({ nav, onAccess, onGranted, setErr, setOk }) {
  const [hid, setHid] = useState(null)
  const [gr, setGr] = useState({})
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/menu-access').then(setHid).catch(x => setErr(x.message)); api('/permissions/pages').then(setGr).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!hid) return null
  const roles = Object.keys(ROLES).filter(r => r !== 'ADMIN')
  const pages = []
  nav.forEach(n => { if (n.key !== 'account' && !pages.some(p => p.key === n.key)) pages.push(n) })
  const on = (r, k) => !(hid[r] || []).includes(k)
  const GRANTABLE = ['announce'] // safe, read-only pages the administrator may open to any role
  const flipGrant = (r, k) => setGr(g => { const cur = g[r] || []; return { ...g, [r]: cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k] } })
  const flip = (r, k) => setHid(h => { const cur = h[r] || []; return { ...h, [r]: cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k] } })
  const save = async () => {
    setErr(''); setOk(''); setBusy(true)
    try { const r = await api('/menu-access', { method: 'PUT', body: hid }); setHid(r); onAccess && onAccess(r); const g = await api('/permissions/pages', { method: 'PUT', body: gr }); setGr(g); onGranted && onGranted(g); setOk(t('Saved. People see the change the next time they open the app or reload.')) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="card apset">
      <h2>{t('Who sees what')}</h2>
      <p className="hint">{t('Tick the pages each role sees in its menu. A page that is not ticked is hidden from that role. “My account” is always shown, and the Administrator always sees everything. A dash means the role does not have that page.')}</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ minWidth: 640 }}>
          <thead><tr><th>{t('Page')}</th>{roles.map(r => <th key={r} style={{ textAlign: 'center' }}>{t(ROLES[r].split(' (')[0])}</th>)}</tr></thead>
          <tbody>
            {pages.map(p => (
              <tr key={p.key}>
                <td><b>{t(p.label)}</b></td>
                {roles.map(r => <td key={r} style={{ textAlign: 'center' }}>{p.roles.includes(r)
                  ? <input type="checkbox" checked={on(r, p.key)} onChange={() => flip(r, p.key)} aria-label={t(p.label) + ' – ' + t(ROLES[r].split(' (')[0])} />
                  : GRANTABLE.includes(p.key)
                    ? <input type="checkbox" checked={(gr[r] || []).includes(p.key)} onChange={() => flipGrant(r, p.key)} aria-label={t(p.label) + ' – ' + t(ROLES[r].split(' (')[0])} />
                    : <span className="muted">–</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small className="hint">{t('Announcements can be opened to any role. That role then only reads what was sent. It cannot send.')}</small><br />
      <small className="hint">{t('To give tabs to one department only (for example Public Relations), open Departments and tick “Tabs for this department”. This table is for a whole role.')}</small><br />
      <button type="button" className="btn" disabled={busy} onClick={save} style={{ marginTop: 12 }}>{busy ? t('Saving…') : t('Save')}</button>
    </div>
  )
}

/** Page by page rules: for one role, tick what it may do on each page. The server enforces it. */
function RoleRules({ nav, onRules, setErr, setOk }) {
  const roles = Object.keys(ROLES).filter(r => r !== 'ADMIN')
  const [role, setRole] = useState(roles[0])
  const [off, setOff] = useState(null)
  const [pages, setPages] = useState([])
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/permissions/rules').then(r => { setOff(r.off || {}); setPages(r.pages || []) }).catch(x => setErr(x.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!off) return null
  const ACTS = [['view', 'View'], ['create', 'Create'], ['change', 'Change'], ['delete', 'Delete']]
  const rows = []
  nav.forEach(n => { if (pages.includes(n.key) && n.roles.includes(role) && !rows.some(p => p.key === n.key)) rows.push(n) })
  const allowed = (k, a) => !((off[role] || {})[k] || []).includes(a)
  const flip = (k, a) => setOff(o => {
    const mine = { ...(o[role] || {}) }, cur = mine[k] || []
    mine[k] = cur.includes(a) ? cur.filter(x => x !== a) : [...cur, a]
    return { ...o, [role]: mine }
  })
  const allOn = () => setOff(o => ({ ...o, [role]: {} }))
  const save = async () => {
    setErr(''); setOk(''); setBusy(true)
    try { const r = await api('/permissions/rules', { method: 'PUT', body: off }); setOff(r.off || {}); onRules && onRules(r.off || {}); setOk(t('Saved. People see the change the next time they open the app or reload.')) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="card apset">
      <h2>{t('Role permissions')}</h2>
      <p className="hint">{t('Choose a role, then tick what it may do on each page. View is reading, Create adds a new record, Change edits a record or takes an action on it, Delete removes. An unticked action is refused by the server. Unticking View also hides the page from the menu. A page can still show an error if another page needs to read its data. The Administrator always has everything.')}</p>
      <label>{t('Role')}</label>
      <select value={role} onChange={e => setRole(e.target.value)}>{roles.map(r => <option key={r} value={r}>{t(ROLES[r].split(' (')[0])}</option>)}</select>
      <div style={{ overflowX: 'auto', marginTop: 10 }}>
        <table className="tbl" style={{ minWidth: 480 }}>
          <thead><tr><th>{t('Page')}</th>{ACTS.map(([a, l]) => <th key={a} style={{ textAlign: 'center' }}>{t(l)}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} className="muted">{t('This role has no pages that can be limited.')}</td></tr>}
            {rows.map(p => (
              <tr key={p.key}>
                <td><b>{t(p.label)}</b></td>
                {ACTS.map(([a, l]) => <td key={a} style={{ textAlign: 'center' }}>
                  <input type="checkbox" checked={allowed(p.key, a)} onChange={() => flip(p.key, a)} aria-label={t(p.label) + ' – ' + t(l)} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="iact" style={{ marginTop: 12 }}>
        <button type="button" className="btn" disabled={busy} onClick={save}>{busy ? t('Saving…') : t('Save')}</button>
        <button type="button" className="btn ghost" onClick={allOn}>{t('Allow everything for this role')}</button>
      </div>
    </div>
  )
}

/** What each role may do. The server enforces it. A choice saved here wins over the Sera Askiyajie setting. */
function PermissionSettings({ setErr, setOk }) {
  const [p, setP] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/permissions').then(setP).catch(x => setErr(x.message)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null
  const rows = [
    { key: 'forward', label: 'Send an issue to another department', hint: 'Department staff can pass an issue they received to another department, with a note and documents. Sera Askiyajie still sees it in the case history.', roles: ['DEPARTMENT'] },
    { key: 'resolve', label: 'Finish (resolve) a case', hint: 'Officers can finish any issue. Department staff always finish the issues sent to their own department, with a document attached. Sera Askiyajie and Papas can always give the decision.', roles: ['OFFICER'] },
  ]
  const flip = (a, r) => setP(x => ({ ...x, [a]: { ...(x[a] || {}), [r]: !(x[a] || {})[r] } }))
  const save = async () => {
    setErr(''); setOk(''); setBusy(true)
    try { const r = await api('/permissions', { method: 'PUT', body: p }); setP(r); FLOW.perm = r; setOk(t('Saved. People see the change the next time they open the app or reload.')) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="card apset">
      <h2>{t('Who can do what')}</h2>
      <p className="hint">{t('Tick what each role is allowed to do. The server enforces it, so a role that is not ticked cannot do it even by another way. The Administrator never changes case work.')}</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ minWidth: 520 }}>
          <thead><tr><th>{t('Action')}</th><th style={{ textAlign: 'center' }}>{t('Department staff')}</th><th style={{ textAlign: 'center' }}>{t('Case officer')}</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.key}>
                <td><b>{t(r.label)}</b><br /><small className="muted">{t(r.hint)}</small></td>
                {['DEPARTMENT', 'OFFICER'].map(role => <td key={role} style={{ textAlign: 'center' }}>{r.roles.includes(role)
                  ? <input type="checkbox" checked={r.key === 'forward' ? (p[r.key] || {})[role] !== false : !!(p[r.key] || {})[role]} onChange={() => flip(r.key, role)} aria-label={t(r.label) + ' – ' + t(ROLES[role].split(' (')[0])} />
                  : <span className="muted">–</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn" disabled={busy} onClick={save} style={{ marginTop: 12 }}>{busy ? t('Saving…') : t('Save')}</button>
    </div>
  )
}

const SECTIONS = [
  { key: 'general', icon: '', title: 'General', desc: 'Name and logo of the app' },
  { key: 'appointments', icon: '', title: 'Appointments', desc: 'Spots per day and open days' },
  { key: 'messages', icon: '', title: 'Messages', desc: 'Email, text messages and case checking' },
  { key: 'cases', icon: '', title: 'Cases and issues', desc: 'Types of issue, time per type, titles, work status' },
  { key: 'hr', icon: '', title: 'People (HR)', desc: 'Positions people hold in a church' },
  { key: 'places', icon: '', title: 'Sub-cities', desc: 'Where churches are grouped' },
  { key: 'charity', icon: '', title: 'Charity requests', desc: 'Kinds of request a church can make' },
  { key: 'money', icon: '', title: 'Church income and fees', desc: 'Optional: church share and ID card fees' },
  { key: 'access', icon: '', title: 'Who sees what', desc: 'Pages and actions for each role', adminOnly: true },
  { key: 'safety', icon: '', title: 'Backup', desc: 'Download a copy of all data' },
]

export default function Settings({ nav = [], me = {}, onAccess, onGranted, onRules }) {
  const [lists, setLists] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [sec, setSec] = useState(() => { try { return localStorage.getItem('settings:section') || 'general' } catch { return 'general' } })
  const pick = k => { setSec(k); setErr(''); setOk(''); try { localStorage.setItem('settings:section', k) } catch { /* ignore */ } }
  const sections = SECTIONS.filter(x => !x.adminOnly || me.role === 'ADMIN')
  const cur = sections.find(x => x.key === sec) || sections[0]

  const load = async () => { const o = await api('/options'); applyOptions(o); setLists(o) }
  useEffect(() => { load().catch(e => setErr(e.message)) }, [])
  const ed = (kind, title, hint, list, withIcon) => (
    <ListEditor kind={kind} withIcon={false} title={t(title)} hint={t(hint)} list={list || []} onChange={load} setErr={setErr} setOk={setOk} />
  )

  return (
    <>
      <h1>{t('Settings')}</h1>
      <p className="muted">{t('Choose a topic on the left. Changes here appear in every form, list and report.')}</p>
      <div className="setlayout">
        <nav className="setnav" aria-label={t('Settings topics')}>
          {sections.map(x => (
            <button key={x.key} type="button" className={'ccd-nav' + (x.key === sec ? ' on' : '')} onClick={() => pick(x.key)} aria-current={x.key === sec ? 'page' : undefined}>
              <span aria-hidden="true">{x.icon}</span><span className="grow"><b>{t(x.title)}</b><small>{t(x.desc)}</small></span>
            </button>
          ))}
        </nav>
        <div className="setbody">
          <h2 className="settitle">{cur.icon} {t(cur.title)}</h2>
          {err && <div className="ccd-note bad" role="alert"><div>{err}</div></div>}{ok && <div className="ccd-note ok" role="status"><div>{ok}</div></div>}
          {sec === 'access' && me.role === 'ADMIN' && <><AccessSettings nav={nav} onAccess={onAccess} onGranted={onGranted} setErr={setErr} setOk={setOk} /><PermissionSettings setErr={setErr} setOk={setOk} /><RoleRules nav={nav} onRules={onRules} setErr={setErr} setOk={setOk} /></>}
          {sec === 'general' && <><NameSettings setErr={setErr} setOk={setOk} /><LogoSettings setErr={setErr} setOk={setOk} /></>}
          {sec === 'money' && <><ContributionSettings setErr={setErr} setOk={setOk} /><IdPaySettings setErr={setErr} setOk={setOk} /></>}
          {sec === 'appointments' && <AppointmentSettings part="appointments" setErr={setErr} setOk={setOk} />}
          {sec === 'messages' && <><AppointmentSettings part="messages" setErr={setErr} setOk={setOk} /><TelegramSettings setErr={setErr} setOk={setOk} /></>}
          {sec === 'hr' && <>
            {lists && ed('POSITION', 'Positions', 'The choices shown for “Position” on an employee. Add your own, rename or switch one off. Positions already used by people cannot be deleted.', lists.positions)}
          </>}
          {sec === 'cases' && <>
            <RoutingSettings setErr={setErr} setOk={setOk} />
            {lists && ed('CASE_TOPIC', 'Case title / type', 'The first choice when registering a case: what the visit is about. Add your own, rename, switch one off or delete one that was never used.', lists.caseTopics)}
            {lists && ed('ISSUE_TYPE', 'Types of issue', 'Shown when registering a case or a sub-case, and when choosing what a department handles.', lists.issueTypes, true)}
            <WeightSettings setErr={setErr} setOk={setOk} />
            {lists && ed('TITLE', 'Titles before a name', 'Ato, Kesis, Deacon… shown before the name. Add your own, rename or switch one off.', lists.titles)}
            {lists && ed('WORKING_STATUS', 'Work status', 'The choices shown when registering a person. Add your own, rename or switch one off. Built-in ones keep their special rules.', lists.workingStatuses)}
          </>}
          {sec === 'places' && lists && ed('SUB_CITY', 'Sub-cities', 'Churches are grouped by these. Renaming one moves its churches along.', lists.subCities)}
          {sec === 'charity' && lists && ed('REQUEST_TYPE', 'Kinds of charity request', 'Shown when a church asks the diocese for help. Add your own, rename or switch one off.', lists.requestTypes, true)}
          {sec === 'safety' && <BackupCard setErr={setErr} />}
        </div>
      </div>
    </>
  )
}
