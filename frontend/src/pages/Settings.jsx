import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askConfirm } from '../dialog.js'
import { applyOptions } from '../ui.js'
import { setLogo } from '../brand.js'
import BackupCard from '../components/BackupCard.jsx'

/** One editable list: add a new entry, rename it, give it an Amharic name, switch it off or delete it. */
function ListEditor({ title, hint, list, kind, withIcon, onChange, setErr, setOk }) {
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
        {withIcon && <input className="ico" value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} placeholder="🗂️" maxLength={4} aria-label="Icon" />}
        <input value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder={t('Name in English')} required maxLength={120} />
        <input value={form.labelAm} onChange={e => setForm({ ...form, labelAm: e.target.value })} placeholder={t('Name in Amharic (optional)')} maxLength={120} />
        <button className="btn sm">➕ {t('Add')}</button>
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
                <button className="btn ghost sm" onClick={() => setEdit({ id: o.id, label: o.label, labelAm: o.labelAm || '', icon: o.icon || '' })}>✏️ {t('Edit')}</button>
                {!o.system && <button className="btn ghost sm" onClick={() => toggle(o)}>{o.active ? t('Switch off') : t('Switch on')}</button>}
                {!o.system && <button className="btn ghost sm" onClick={() => del(o)}>🗑️</button>}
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
function AppointmentSettings({ setErr, setOk }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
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
      <h2>📅 {t('Appointments and text messages')}</h2>
      <p className="hint">{t('Each day has a fixed number of spots. When they are all taken, nobody else can be booked on that day.')}</p>
      <label>{t('Spots per day')}</label>
      <input type="number" min={1} max={500} value={f.capacity} onChange={e => setF({ ...f, capacity: e.target.value })} required style={{ maxWidth: 140 }} />
      <label>{t('Days we give appointments')}</label>
      <div className="chips">{WEEK.map(([k, v]) => <button type="button" key={k} className={'chip' + (f.openDays.includes(k) ? ' on' : '')} onClick={() => toggle(k)}>{t(v)}</button>)}</div>
      <label>{t('Default message language (when the customer did not choose)')}</label>
      <select value={f.smsLanguage === 'EN' ? 'EN' : 'AM'} onChange={e => setF({ ...f, smsLanguage: e.target.value })} style={{ maxWidth: 260 }}>
        <option value="AM">አማርኛ (Amharic)</option><option value="EN">English</option>
      </select>
      <label>{t('Web address of this app (put in the messages)')}</label>
      <input type="url" value={f.publicUrl || ''} onChange={e => setF({ ...f, publicUrl: e.target.value })} placeholder="https://church-case-desk.vercel.app" maxLength={200} />
      <small className="hint">{t('The messages then tell the person where to follow their case. Leave it empty to send no link.')}</small>
      <h3 style={{ margin: '18px 0 0' }}>🔐 {t('Customers checking their case')}</h3>
      <small className="hint">{t('A customer enters the case number and their email or phone, then a one-time code that we send to the contact on the case.')}</small>
      <div className="grid">
        <div><label>{t('The code works for (minutes)')}</label><input type="number" min={1} max={60} value={f.otpMinutes ?? 10} onChange={e => setF({ ...f, otpMinutes: e.target.value })} /></div>
        <div><label>{t('The case stays visible for (minutes)')}</label><input type="number" min={1} max={240} value={f.viewMinutes ?? 15} onChange={e => setF({ ...f, viewMinutes: e.target.value })} /></div>
      </div>
      <label>{t('Send the case number first by')}</label>
      <div className="chips">{[['EMAIL', '✉️ ' + t('Email')], ['SMS', '📱 ' + t('Text message')], ['BOTH', t('Text message and email')]].map(([k, v]) =>
        <button type="button" key={k} className={'chip' + ((f.notifyChannel || 'EMAIL') === k ? ' on' : '')} onClick={() => setF({ ...f, notifyChannel: k })}>{v}</button>)}</div>
      {(f.notifyChannel || 'EMAIL') !== 'BOTH' && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={f.notifyFallback !== false} onChange={e => setF({ ...f, notifyFallback: e.target.checked })} />
          {' '}{t('If that is not possible, use the other way')}
        </label>)}
      <small className="hint">{t('Not possible means the person gave no email or phone number for it, or sending failed. Staff can always send it again by either way from the case.')}</small>
      <div className={'banner' + (f.emailMode === 'smtp' ? '' : ' warn')} style={{ marginTop: 12 }}>
        {f.emailMode === 'smtp' ? '✅ ' + t('Emails are sent through the mail server.') : '⚠️ ' + t('Emails are not sent yet: they are only written to the server log. Ask the developer to set up the mail server (MAIL_MODE=smtp) in the server settings.')}
      </div>
      <div className={'banner' + (f.smsMode === 'http' ? '' : ' warn')} style={{ marginTop: 12 }}>
        {f.smsMode === 'http' ? '✅ ' + t('Text messages are sent through the SMS provider.') : '⚠️ ' + t('Text messages are not sent yet: they are only written to the server log. Ask the developer to switch on the SMS provider (Ethio Telecom) in the server settings.')}
      </div>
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
      <h2>⚖️ {t('Weight of each type of case')}</h2>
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
      <h2>🖼️ {t('Logo')}</h2>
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

export default function Settings() {
  const [lists, setLists] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = async () => { const o = await api('/options'); applyOptions(o); setLists(o) }
  useEffect(() => { load().catch(e => setErr(e.message)) }, [])

  return (
    <>
      <h1>{t('Settings')}</h1>
      <p className="muted">{t('These lists fill the dropdowns in the whole app. Add a new entry here and it appears in every form, filter and report.')}</p>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      <LogoSettings setErr={setErr} setOk={setOk} />
      <AppointmentSettings setErr={setErr} setOk={setOk} />
      <WeightSettings setErr={setErr} setOk={setOk} />
      <BackupCard setErr={setErr} />
      {lists && (
        <div className="cols">
          <ListEditor kind="ISSUE_TYPE" withIcon title={t('Types of issue')} hint={t('Shown when registering a case or a sub-case, and when choosing what a department handles.')}
            list={lists.issueTypes} onChange={load} setErr={setErr} setOk={setOk} />
          <ListEditor kind="REQUEST_TYPE" withIcon title={t('Kinds of charity request')} hint={t('Shown when a church asks the diocese for help. Add your own, rename or switch one off.')}
            list={lists.requestTypes || []} onChange={load} setErr={setErr} setOk={setOk} />
          <ListEditor kind="SUB_CITY" title={t('Sub-cities')} hint={t('Churches are grouped by these. Renaming one moves its churches along.')}
            list={lists.subCities} onChange={load} setErr={setErr} setOk={setOk} />
          <ListEditor kind="TITLE" title={t('Titles before a name')} hint={t('Ato, Kesis, Deacon… shown before the name. Add your own, rename or switch one off.')}
            list={lists.titles || []} onChange={load} setErr={setErr} setOk={setOk} />
          <ListEditor kind="WORKING_STATUS" title={t('This person is')} hint={t('The choices shown when registering a person. Add your own, rename or switch one off. Built-in ones keep their special rules.')}
            list={lists.workingStatuses || []} onChange={load} setErr={setErr} setOk={setOk} />
        </div>
      )}
    </>
  )
}
