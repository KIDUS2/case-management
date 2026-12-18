import { useEffect, useState } from 'react'
import { isFull } from '../ui.js'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { CATEGORY, catOptions, SUB_CITIES } from '../ui.js'

const empty = { name: '', handlesCategory: '', morningSpots: '', afternoonSpots: '', subCity: '' }

/** The admin decides which departments exist. Issues can only be sent to active ones. */
export default function Departments({ me }) {
  const admin = !me || isFull(me.role)
  const [list, setList] = useState([])
  const [form, setForm] = useState(empty)
  const [edit, setEdit] = useState(null) // { id, name, handlesCategory }
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = () => api('/departments').then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  const n = v => (v === '' || v == null ? 0 : Number(v))
  const work = async (d, v) => { setErr(''); try { await api('/departments/' + d.id + '/work', { method: 'PUT', body: v }); load() } catch (x) { setErr(x.message) } }
  const body = f => ({ name: f.name, handlesCategory: f.handlesCategory || null, morningSpots: n(f.morningSpots), afternoonSpots: n(f.afternoonSpots), subCity: f.subCity || null })
  const add = async e => {
    e.preventDefault(); setErr(''); setOk('')
    try { await api('/departments', { method: 'POST', body: body(form) }); setForm(empty); setOk('Department added '); load() } catch (x) { setErr(x.message) }
  }
  const save = async d => {
    setErr(''); setOk('')
    try { await api('/departments/' + d.id, { method: 'PUT', body: { ...body(edit), active: d.active } }); setEdit(null); load() } catch (x) { setErr(x.message) }
  }
  const toggle = async d => {
    setErr(''); setOk('')
    try { await api('/departments/' + d.id, { method: 'PUT', body: { name: d.name, handlesCategory: d.handlesCategory, active: !d.active } }); load() } catch (x) { setErr(x.message) }
  }

  const catSelect = (value, onChange) => (
    <select value={value || ''} onChange={e => onChange(e.target.value)}>
      <option value="">Any kind of issue</option>
      {catOptions().map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
    </select>
  )

  return (
    <>
      <h1>Departments</h1>
      <p className="muted">{admin ? 'The offices that receive issues (HR, Finance, Legal…). Add, rename or switch them off. Staff accounts are linked to a department in Users.' : 'The offices of your sub-city that receive issues. Add, rename or switch them off. Create their staff accounts under Department staff.'}</p>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      <form className="card grid inlineadd" onSubmit={add}>
        <div><label>Department name</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required maxLength={120} /></div>
        <div><label>Normally handles</label>{catSelect(form.handlesCategory, v => setForm({ ...form, handlesCategory: v }))}</div>
        {admin && <div><label>{t('Belongs to')}</label><select value={form.subCity} onChange={e => setForm({ ...form, subCity: e.target.value })}><option value="">{t('The diocese (main office)')}</option>{SUB_CITIES.map(s => <option key={s} value={s}>{s}</option>)}</select></div>}
        <div><label>{t('Morning spots')}</label><input type="number" min={0} max={500} value={form.morningSpots} onChange={e => setForm({ ...form, morningSpots: e.target.value })} placeholder={t('no limit')} /></div>
        <div><label>{t('Afternoon spots')}</label><input type="number" min={0} max={500} value={form.afternoonSpots} onChange={e => setForm({ ...form, afternoonSpots: e.target.value })} placeholder={t('no limit')} /></div>
        <button className="btn">Add department</button>
      </form>
      <div className="card list">
        {list.map(d => (
          <div className={'row' + (d.active ? '' : ' off')} key={d.id} style={{ flexWrap: 'wrap' }}>
            <div className="avatar">{(d.name || "?").trim()[0]}</div>
            {edit?.id === d.id ? (
              <>
                <input style={{ flex: '1 1 180px' }} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} />
                <div style={{ flex: '1 1 180px' }}>{catSelect(edit.handlesCategory, v => setEdit({ ...edit, handlesCategory: v }))}</div>
                <input type="number" min={0} max={500} style={{ flex: '0 0 110px' }} placeholder={t('Morning')} title={t('Morning spots (empty = no limit)')} value={edit.morningSpots} onChange={e => setEdit({ ...edit, morningSpots: e.target.value })} />
                <input type="number" min={0} max={500} style={{ flex: '0 0 110px' }} placeholder={t('Afternoon')} title={t('Afternoon spots (empty = no limit)')} value={edit.afternoonSpots} onChange={e => setEdit({ ...edit, afternoonSpots: e.target.value })} />
                <button className="btn sm" style={{ margin: 0 }} onClick={() => save(d)}>Save</button>
                <button className="btn ghost sm" onClick={() => setEdit(null)}>Cancel</button>
              </>
            ) : (
              <>
                <div className="grow">
                  <b>{d.name}</b>{d.subCity && <span className="badge" style={{ marginLeft: 8 }}>{d.subCity}</span>}
                  <small>{d.handlesCategory ? CATEGORY[d.handlesCategory].icon + ' ' + CATEGORY[d.handlesCategory].label : 'Any kind of issue'} · {t('{n} staff accounts', { n: d.staff })}{d.morningSpots || d.afternoonSpots ? ' · ' + t('Spots: morning {a}, afternoon {b}', { a: d.morningSpots || '–', b: d.afternoonSpots || '–' }) : ''}{d.active ? '' : ' · ' + t('switched off')}</small>
                </div>
                {me.role === 'ADMIN' && <>
                  <details className="dept-tabs">
                    <summary className="btn ghost sm">{t('Tabs for this department')} ({[d.hrWork, d.noticeWork, d.bulkWork, d.logWork, d.announceWork, d.announceSend, d.canRegister].filter(Boolean).length})</summary>
                    <div className="dept-tabs-box">
                      <p className="muted">{t('Tick the tabs everyone in this department can open. Nothing is ticked by default.')}</p>
                      {[['hr', 'hrWork', 'HR management', 'Everyone in this department also uses HR management.'],
                        ['notice', 'noticeWork', 'Public notices', 'Everyone in this department may post notices and open positions on the public home page.'],
                        ['bulk', 'bulkWork', 'Text many people', 'Everyone in this department may send text messages to many phone numbers.'],
                        ['log', 'logWork', 'Messages sent', 'Everyone in this department can see the messages that were sent.'],
                        ['announce', 'announceWork', 'Announcements', 'Everyone in this department can read the Announcements page. They cannot send.'],
                        ['send', 'announceSend', 'Send announcements', 'Everyone in this department can write and send announcements, and plan them for later.'],
                        ['register', 'canRegister', 'Register case', 'Staff of this department may register new cases themselves.']].map(([k, f, label, hint]) => (
                        <label className="check" key={k} title={t(hint)}><input type="checkbox" checked={!!d[f]} onChange={e => work(d, { hr: !!d.hrWork, notice: !!d.noticeWork, bulk: !!d.bulkWork, log: !!d.logWork, announce: !!d.announceWork, send: !!d.announceSend, register: !!d.canRegister, [k]: e.target.checked })} /> {t(label)}</label>))}
                    </div>
                  </details>
                </>}
                <button className="btn ghost sm" onClick={() => setEdit({ id: d.id, name: d.name, handlesCategory: d.handlesCategory || '', morningSpots: d.morningSpots || '', afternoonSpots: d.afternoonSpots || '' })}>Edit</button>
                <button className={'btn ghost sm' + (d.active ? ' danger' : '')} onClick={() => toggle(d)}>{d.active ? 'Switch off' : 'Switch on'}</button>
              </>
            )}
          </div>
        ))}
        {list.length === 0 && <p className="muted">No departments yet.</p>}
      </div>
    </>
  )
}
