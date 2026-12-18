import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { askText } from '../dialog.js'
import PasswordInput from '../components/PasswordInput.jsx'

const empty = { username: '', fullName: '', password: '', phone: '' }

/** The head of the HR office, or of a department, manages the staff accounts of that unit. */
export default function UnitStaff({ me }) {
  const [staff, setStaff] = useState([])
  const [form, setForm] = useState(empty)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = () => api('/unit/staff').then(setStaff).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  const add = async e => {
    e.preventDefault(); setErr(''); setOk('')
    try {
      await api('/unit/staff', { method: 'POST', body: { ...form, role: me.role } })
      setForm(empty); setOk(t('Account added. They choose their own password at first sign-in.')); load()
    } catch (x) { setErr(x.message) }
  }
  const patch = async (u, body) => {
    setErr(''); setOk('')
    try { await api('/unit/staff/' + u.id, { method: 'PUT', body }); load() } catch (x) { setErr(x.message) }
  }
  const reset = async u => {
    const p = await askText(t('New password for {n} (min 8 characters):', { n: u.fullName }), { title: t('Reset password'), type: 'password', minLength: 8 })
    if (p) patch(u, { password: p })
  }

  return (
    <>
      <h1>{t('My staff')}</h1>
      <p className="muted">{t('Accounts for the people who work in your unit. You can add them, reset their passwords and switch them off. The administrator sets roles and job titles.')}{me.departmentName ? ' · ' + me.departmentName : ''}</p>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      <form className="card grid inlineadd" onSubmit={add}>
        <div><label>{t('Full name')}</label><input value={form.fullName} onChange={set('fullName')} required maxLength={120} /></div>
        <div><label>{t('Username')}</label><input value={form.username} onChange={set('username')} required minLength={3} autoCapitalize="none" /></div>
        <div><label>{t('Password')}</label><PasswordInput value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></div>
        <div><label>{t('Phone')}</label><input value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={40} /></div>
        <button className="btn">{t('Add account')}</button>
      </form>
      <div className="card list">
        {staff.map(u => (
          <div className={'row' + (u.active ? '' : ' off')} key={u.id} style={{ flexWrap: 'wrap' }}>
            <div className="avatar">{u.fullName[0]}</div>
            <div className="grow" style={{ minWidth: 160 }}><b>{u.fullName}</b><small>@{u.username}{u.unitHead ? ' · ' + t('Head of unit') : ''}{u.active ? '' : ' · ' + t('deactivated')}</small></div>
            {!u.unitHead && <button className="btn ghost sm" onClick={() => reset(u)}>{t('Reset password')}</button>}
            {!u.unitHead && <button className={'btn ghost sm' + (u.active ? ' danger' : '')} onClick={() => patch(u, { active: !u.active })}>{u.active ? t('Deactivate') : t('Activate')}</button>}
          </div>
        ))}
        {staff.length === 0 && <p className="muted">{t('No staff accounts yet.')}</p>}
      </div>
    </>
  )
}
