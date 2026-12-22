import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ROLES, SUB_CITIES } from '../ui.js'
import { askText, askConfirm } from '../dialog.js'
import PasswordInput from '../components/PasswordInput.jsx'

const empty = { username: '', fullName: '', password: '', role: 'RECEPTION', departmentId: '', jobTitle: '', phone: '', email: '', canViewAll: false, subCity: '' }

export default function Users({ me }) {
  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState(empty)
  const [find, setFind] = useState('')
  const [role, setRole] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [edit, setEdit] = useState(null) // { id, fullName, jobTitle, phone, email, canViewAll }

  const load = () => api('/users').then(setUsers).catch(e => setErr(e.message))
  useEffect(() => { load(); api('/departments').then(setDepartments).catch(() => {}) }, [])
  const set = k => e => setForm({ ...form, [k]: e.target.value })
  const activeDepts = departments.filter(d => d.active)

  const add = async e => {
    e.preventDefault(); setErr(''); setOk('')
    try {
      await api('/users', { method: 'POST', body: { ...form, departmentId: form.role === 'DEPARTMENT' ? Number(form.departmentId) || null : null, subCity: form.role === 'SUBCITY' ? form.subCity : null, canViewAll: form.role !== 'ADMIN' && form.canViewAll } })
      setForm(empty); setOk('User added '); setShowAdd(false); load()
    } catch (x) { setErr(x.message) }
  }
  const patch = async (u, body) => {
    setErr(''); setOk('')
    try {
      const r = await api('/users/' + u.id, { method: 'PUT', body })
      // change the row where it is: the list keeps its order and the person does not jump or vanish
      if (r && r.id) setUsers(list => list.map(x => (x.id === r.id ? { ...x, ...r } : x))); else load()
    } catch (x) { setErr(x.message); load() }
  }
  const reset = async u => { const p = await askText(t('New password for {n} (min 8 characters):', { n: u.fullName }), { title: t('Reset password'), type: 'password', minLength: 8 }); if (p) patch(u, { password: p }) }
  const setHead = async (u, head) => {
    setErr(''); setOk('')
    try { await api('/users/' + u.id + '/unit-head', { method: 'PUT', body: { head } }); load() } catch (x) { setErr(x.message) }
  }
  const setHr = async (u, on) => {
    setErr(''); setOk('')
    try { await api('/users/' + u.id + '/hr-access', { method: 'PUT', body: { on } }); load() } catch (x) { setErr(x.message) }
  }
  const setNotice = async (u, on) => {
    setErr(''); setOk('')
    try { await api('/users/' + u.id + '/notice-access', { method: 'PUT', body: { on } }); load() } catch (x) { setErr(x.message) }
  }
  const saveDetails = async () => {
    const { id, ...body } = edit
    await patch({ id }, body); setEdit(null)
  }
  const changeRole = (u, r) => {
    if (r === 'SUBCITY') return patch(u, { role: r, subCity: u.subCity || SUB_CITIES[0] })
    if (r !== 'DEPARTMENT') return patch(u, { role: r })
    const d = activeDepts[0]
    if (!d) return setErr('Add a department first (Departments page).')
    patch(u, { role: r, departmentId: u.departmentId || d.id })
  }

  const f = find.trim().toLowerCase()
  const shown = users.filter(u => (!role || u.role === role) && (!f || u.fullName.toLowerCase().includes(f) || u.username.includes(f)))

  return (
    <>
      <div className="head"><div><h1>Users</h1><p className="muted">Add staff and choose what each person can do. Department staff only see the issues sent to their own department.</p></div>
        <button className="btn" onClick={() => setShowAdd(v => !v)}>{showAdd ? '✕' + t('Close') : '' + t('Add user')}</button></div>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      {showAdd && <form className="card grid addform" onSubmit={add}>
        <div><label>Full name</label><input value={form.fullName} onChange={set('fullName')} required /></div>
        <div><label>Username</label><input value={form.username} onChange={set('username')} required minLength={3} autoCapitalize="none" /></div>
        <div><label>Password</label><PasswordInput value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" /></div>
        <div><label>Role</label><select value={form.role} onChange={set('role')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {form.role === 'DEPARTMENT' && (
          <div className="span"><label>Department</label>
            <select value={form.departmentId} onChange={set('departmentId')} required>
              <option value="">Choose the department…</option>
              {activeDepts.map(d => <option key={d.id} value={d.id}>{d.name}{d.subCity ? ' · ' + d.subCity : ''}</option>)}
            </select></div>
        )}
        {form.role === 'SUBCITY' && (
          <div className="span"><label>{t('Sub-city')}</label>
            <select value={form.subCity} onChange={set('subCity')} required>
              <option value="">{t('Choose the sub-city…')}</option>
              {SUB_CITIES.map(x => <option key={x} value={x}>{x}</option>)}
            </select>
            <small className="muted">{t('This account can submit and follow cases for churches of this sub-city only.')}</small></div>
        )}
        <div><label>Job title (optional)</label><input value={form.jobTitle} onChange={set('jobTitle')} maxLength={120} /></div>
        <div><label>Phone (optional)</label><input value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={40} /></div>
        <div className="span"><label>Email (optional)</label><input type="email" value={form.email} onChange={set('email')} maxLength={120} /></div>
        {form.role !== 'ADMIN' && form.role !== 'SUBCITY' && <label className="check span"><input type="checkbox" checked={form.canViewAll} onChange={e => setForm({ ...form, canViewAll: e.target.checked })} /> Can see every case (otherwise only cases they registered or are added to)</label>}
        <button className="btn addbtn">Add user</button>
      </form>}

      <div className="card list">
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <input style={{ flex: '2 1 200px' }} placeholder="Search by name or username…" value={find} onChange={e => setFind(e.target.value)} />
          <select style={{ flex: '1 1 160px' }} value={role} onChange={e => setRole(e.target.value)}>
            <option value="">All roles</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {shown.map(u => (
          <div className={'row' + (u.active ? '' : ' off')} key={u.id} style={{ flexWrap: 'wrap' }}>
            <div className="avatar">{u.fullName[0]}</div>
            <div className="grow" style={{ minWidth: 160 }}><b>{u.fullName}</b> <span className={'chip' + (u.active ? ' on' : '')} style={{ fontSize: '.75rem', padding: '1px 8px', cursor: 'default' }}>{u.active ? t('In service') : t('Stopped service')}</span><small>@{u.username}{u.jobTitle ? ' · ' + u.jobTitle : ''}{u.departmentName ? ' · ' + u.departmentName : ''}{u.subCity ? ' · ' + u.subCity : ''}{u.active ? '' : ' · deactivated'}</small>
              {(u.phone || u.email) && <small>{[u.phone, u.email].filter(Boolean).join(' · ')}</small>}
              {u.role !== 'ADMIN' && u.role !== 'SUBCITY' && <small>{u.canViewAll ? 'Can see every case' : 'Sees only cases they registered or were added to'}</small>}</div>
            {(u.role === 'DEPARTMENT' || u.role === 'OFFICER' || u.role === 'RECEPTION') && <label className="check" title={t('This person can write notices and open positions that appear on the public home page.')}><input type="checkbox" checked={!!u.canNotice} disabled={me.role !== 'ADMIN'} onChange={e => setNotice(u, e.target.checked)} /> {t('Posts public notices')}</label>}
            {(u.role === 'DEPARTMENT' || u.role === 'OFFICER') && <label className="check" title={t('This person keeps their own work and also sees HR management, with the same rights as the HR office.')}><input type="checkbox" checked={!!u.hrAccess} disabled={me.role !== 'ADMIN'} onChange={e => setHr(u, e.target.checked)} /> {t('Also uses HR management')}</label>}
            {(u.role === 'HR' || u.role === 'DEPARTMENT') && <label className="check" title={t('The head of a unit can add, deactivate and reset the passwords of the staff in the same unit.')}><input type="checkbox" checked={!!u.unitHead} disabled={me.role !== 'ADMIN'} onChange={e => setHead(u, e.target.checked)} /> {t('Head of unit')}</label>}
            <select value={u.role} disabled={u.username === me.username} onChange={e => changeRole(u, e.target.value)}>
              {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {u.role === 'SUBCITY' && (
              <select value={u.subCity || ''} onChange={e => patch(u, { subCity: e.target.value })}>
                {SUB_CITIES.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            )}
            {u.role === 'DEPARTMENT' && (
              <select value={u.departmentId || ''} onChange={e => patch(u, { departmentId: Number(e.target.value) })}>
                {departments.filter(d => d.active || d.id === u.departmentId).map(d => <option key={d.id} value={d.id}>{d.name}{d.subCity ? ' · ' + d.subCity : ''}</option>)}
              </select>
            )}
            <button className="btn ghost sm" title={t('Edit details')} onClick={() => setEdit({ id: u.id, fullName: u.fullName, jobTitle: u.jobTitle || '', phone: u.phone || '', email: u.email || '', canViewAll: u.canViewAll })}>{t('Details')}</button>
            <button className="btn ghost sm" title={t('Set a new password for this person. They must choose their own at the next sign-in.')} onClick={() => reset(u)}>{t('Reset password')}</button>
            <button className={'btn ghost sm' + (u.active ? ' danger' : '')} disabled={u.username === me.username} onClick={() => patch(u, { active: !u.active })}>{u.active ? t('Stop service') : t('Restore service')}</button>
            <button className="btn ghost sm danger" disabled={u.username === me.username} title={t('Remove from the list. The records stay in the database.')} onClick={async () => { if (await askConfirm(t('Remove {n} from the list? They can no longer sign in. Their past work and records stay in the database.', { n: u.fullName }), { title: t('Delete user'), confirmText: t('Delete') })) { setErr(''); try { await api('/users/' + u.id, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) } } }}>{t('Delete')}</button>
          </div>
        ))}
        {edit && (
          <div className="panel">
            <h2>Edit details</h2>
            <div className="grid">
              <div><label>Full name</label><input value={edit.fullName} onChange={e => setEdit({ ...edit, fullName: e.target.value })} /></div>
              <div><label>Job title</label><input disabled={me.role !== 'ADMIN'} value={edit.jobTitle} onChange={e => setEdit({ ...edit, jobTitle: e.target.value })} /></div>
              <div><label>Phone</label><input value={edit.phone} onChange={e => setEdit({ ...edit, phone: e.target.value })} inputMode="tel" /></div>
              <div><label>Email</label><input type="email" value={edit.email} onChange={e => setEdit({ ...edit, email: e.target.value })} /></div>
            </div>
            {users.find(x => x.id === edit.id)?.role !== 'ADMIN' && <label className="check"><input type="checkbox" checked={edit.canViewAll} onChange={e => setEdit({ ...edit, canViewAll: e.target.checked })} /> Can see every case</label>}
            <div className="iact"><button className="btn sm" onClick={saveDetails}>Save</button><button className="btn ghost sm" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>
        )}
        {shown.length === 0 && <p className="muted">No users match.</p>}
      </div>
    </>
  )
}
