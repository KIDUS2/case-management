import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askText } from '../dialog.js'
import PasswordInput from '../components/PasswordInput.jsx'
import Select from '../components/Select.jsx'

const empty = { username: '', fullName: '', password: '', departmentId: '', jobTitle: '', phone: '' }

/** A sub-city office creates and manages the staff accounts of its own departments. */
export default function SubCityStaff() {
  const [staff, setStaff] = useState([])
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(empty)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = () => api('/subcity/staff').then(setStaff).catch(e => setErr(e.message))
  useEffect(() => { load(); api('/departments').then(d => setDepartments(d.filter(x => x.active))).catch(() => {}) }, [])
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const add = async e => {
    e.preventDefault(); setErr(''); setOk('')
    try {
      await api('/subcity/staff', { method: 'POST', body: { ...form, departmentId: Number(form.departmentId) || null, role: 'DEPARTMENT' } })
      setForm(empty); setOk(t('Account added. They choose their own password at first sign-in.')); load()
    } catch (x) { setErr(x.message) }
  }
  const patch = async (u, body) => {
    setErr(''); setOk('')
    try { await api('/subcity/staff/' + u.id, { method: 'PUT', body }); load() } catch (x) { setErr(x.message) }
  }
  const reset = async u => {
    const p = await askText(t('New password for {n} (min 8 characters):', { n: u.fullName }), { title: t('Reset password'), type: 'password', minLength: 8 })
    if (p) patch(u, { password: p })
  }

  return (
    <>
      <h1>{t('Department staff')}</h1>
      <p className="muted">{t('Accounts for the people who work in your sub-city departments. They see only the issues sent to their department.')}</p>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      {departments.length === 0
        ? <div className="card empty">{t('Add a department first (My departments).')}</div>
        : <form className="card grid inlineadd" onSubmit={add}>
            <div><label>{t('Full name')}</label><input value={form.fullName} onChange={set('fullName')} required maxLength={120} /></div>
            <div><label>{t('Username')}</label><input value={form.username} onChange={set('username')} required minLength={3} autoCapitalize="none" /></div>
            <div><label>{t('Password')}</label><PasswordInput value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></div>
            <div><label>{t('Department')}</label>
              <Select block value={String(form.departmentId)} onChange={v => setForm({ ...form, departmentId: v })} label={t('Department')}
                options={[{ value: '', label: t('Choose the department…') }, ...departments.map(d => ({ value: String(d.id), label: d.name }))]} /></div>
            <div><label>{t('Phone')}</label><input value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={40} /></div>
            <button className="btn" disabled={!form.departmentId}>{t('Add account')}</button>
          </form>}
      <div className="card list">
        {staff.map(u => (
          <div className={'row' + (u.active ? '' : ' off')} key={u.id} style={{ flexWrap: 'wrap' }}>
            <div className="avatar">{u.fullName[0]}</div>
            <div className="grow" style={{ minWidth: 160 }}><b>{u.fullName}</b><small>@{u.username}{u.departmentName ? ' · ' + u.departmentName : ''}{u.active ? '' : ' · ' + t('deactivated')}</small></div>
            <div style={{ minWidth: 200 }}>
              <Select block value={String(u.departmentId || '')} onChange={v => patch(u, { departmentId: Number(v) })} label={t('Department')}
                options={departments.concat(departments.some(d => d.id === u.departmentId) ? [] : [{ id: u.departmentId, name: u.departmentName }]).map(d => ({ value: String(d.id), label: d.name }))} />
            </div>
            <button className="btn ghost sm" onClick={() => reset(u)}>{t('Reset password')}</button>
            <button className={'btn ghost sm' + (u.active ? ' danger' : '')} onClick={() => patch(u, { active: !u.active })}>{u.active ? t('Deactivate') : t('Activate')}</button>
          </div>
        ))}
        {staff.length === 0 && <p className="muted">{t('No staff accounts yet.')}</p>}
      </div>
    </>
  )
}
