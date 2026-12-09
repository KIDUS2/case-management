import { useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import Prefs from '../components/Prefs.jsx'
import PasswordInput from '../components/PasswordInput.jsx'

/** Shown instead of the app until a new or reset account has chosen its own password. */
export default function ForcePassword({ user, onDone, onLogout }) {
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault(); setErr('')
    if (next.length < 8) return setErr(t('Please type at least {n} characters.', { n: 8 }))
    if (next !== again) return setErr(t('The two new passwords do not match.'))
    setBusy(true)
    try { await api('/auth/password', { method: 'POST', body: { currentPassword: cur, newPassword: next } }); onDone({ ...user, mustChangePassword: false }) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <div className="center loginhero">
      <div className="loginprefs"><Prefs /></div>
      <form className="card login" onSubmit={submit}>
        <img className="loginlogo" src="/logo.png" alt="" />
        <h1>{t('Choose your own password')}</h1>
        <p className="muted">{t('Hello {n}. The password you were given is only for the first sign-in. Choose one that only you know.', { n: user.fullName })}</p>
        <label className="ccd-field"><span>{t('Password you were given')}</span><PasswordInput className="ccd-in" value={cur} onChange={e => setCur(e.target.value)} autoFocus autoComplete="current-password" required /></label>
        <label className="ccd-field"><span>{t('New password (at least 8 characters)')}</span><PasswordInput className="ccd-in" value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" required minLength={8} /></label>
        <label className="ccd-field"><span>{t('New password again')}</span><PasswordInput className="ccd-in" value={again} onChange={e => setAgain(e.target.value)} autoComplete="new-password" required minLength={8} /></label>
        {err && <div className="ccd-note bad" role="alert"><div>{err}</div></div>}
        <button className="ccd-btn" style={{ width: '100%', justifyContent: 'center', marginTop: 16 }} disabled={busy} aria-busy={busy}>{busy ? t('Saving…') : t('Save my password')}</button>
        <button type="button" className="linkbtn" onClick={onLogout}>{t('Log out')}</button>
      </form>
    </div>
  )
}
