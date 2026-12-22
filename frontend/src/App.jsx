import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { isFull } from './ui.js'
import { useBrandName } from './brand.js'
import { api, forgetKept } from './api.js'
import SyncBar from './components/SyncBar.jsx'
import { ROLES, NOTE_ICON, applyOptions, FLOW } from './ui.js'
import Icon from './components/Icon.jsx'
import Login from './pages/Login.jsx'
import ForcePassword from './pages/ForcePassword.jsx'
import Landing from './components/Landing.jsx'
import TrackCase from './pages/TrackCase.jsx'
import AuditLog from './pages/AuditLog.jsx'
import VerifyLetter from './pages/VerifyLetter.jsx'
import Summary from './pages/Summary.jsx'
import Users from './pages/Users.jsx'
import Cases from './pages/Cases.jsx'
import NewCase from './pages/NewCase.jsx'
import Churches from './pages/Churches.jsx'
import Charity from './pages/Charity.jsx'
import Contributions from './pages/Contributions.jsx'
import Announcements from './pages/Announcements.jsx'
import MessageLog from './pages/MessageLog.jsx'
import People from './pages/People.jsx'
import Notices from './pages/Notices.jsx'
import BulkSms from './pages/BulkSms.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Cashier from './pages/Cashier.jsx'
import Hr from './pages/Hr.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Queue from './pages/Queue.jsx'
import Inbox from './pages/Inbox.jsx'
import Departments from './pages/Departments.jsx'
import SubCityStaff from './pages/SubCityStaff.jsx'
import UnitStaff from './pages/UnitStaff.jsx'
import Settings from './pages/Settings.jsx'
import Notifications from './pages/Notifications.jsx'
import Account from './pages/Account.jsx'
import SearchBar from './components/SearchBar.jsx'
import Bell from './components/Bell.jsx'
import Prefs from './components/Prefs.jsx'
import { notify } from './dialog.js'
import { t, onLang } from './i18n.js'

const IDLE_MINUTES = 30 // sign out after this long without use (the token itself lasts 8 hours at most)

const BOSS = ['SERA_ASKIYAJIE', 'PAPAS']
const DESK = ['ADMIN', 'OFFICER', 'RECEPTION', ...BOSS]
/** Which pages each role sees. */
/** A person also gets HR management / public notices when their whole department was given that work (Departments page). */
const withDept = u => (u ? { ...u, hrAccess: !!(u.hrAccess || u.deptHr), canNotice: !!(u.canNotice || u.deptNotice), canRegister: !!u.deptRegister, canAnnounce: !!(u.deptAnnounce || u.deptAnnounceSend), canAnnounceSend: !!u.deptAnnounceSend, canBulk: !!(u.canNotice || u.deptBulk), canLog: !!(u.canNotice || u.deptLog) } : u)
const NAV = [
  { group: 'work', key: 'dashboard', icon: '', label: 'Dashboard', roles: ['ADMIN', ...BOSS] },
  { group: 'work', key: 'summary', icon: '', label: 'Summary', roles: [...DESK, 'DEPARTMENT', 'SUBCITY'] },
  { group: 'work', key: 'inbox', icon: '', label: 'Department inbox', roles: ['DEPARTMENT', 'ADMIN', 'OFFICER', ...BOSS] },
  { group: 'work', key: 'queue', icon: '', label: 'Appointments', roles: DESK },
  { group: 'work', key: 'new', icon: '', label: 'Register case', roles: [...DESK, 'SUBCITY'] },
  { group: 'work', key: 'cases', icon: '', label: 'All cases', roles: [...DESK, 'DEPARTMENT', 'SUBCITY'], subLabel: 'My cases' },
  { group: 'news', key: 'notifications', icon: '', label: 'Notifications', roles: [...DESK, 'DEPARTMENT', 'SUBCITY', 'HR'], badge: true },
  { group: 'news', key: 'announce', icon: '', label: 'Announcements', roles: [...DESK, 'HR'] },
  { group: 'news', key: 'notices', icon: '', label: 'Public notices', roles: ['ADMIN', ...BOSS] },
  { group: 'news', key: 'bulksms', icon: '', label: 'Text many people', roles: ['ADMIN', ...BOSS] },
  { group: 'work', key: 'people', icon: '', label: 'People on cases', roles: ['ADMIN', 'OFFICER', 'RECEPTION', ...BOSS] },
  { group: 'news', key: 'msglog', icon: '', label: 'Messages sent', roles: ['ADMIN', 'OFFICER', ...BOSS] },
  { group: 'news', key: 'subinbox', icon: '', label: 'From sub-cities', roles: ['ADMIN', ...BOSS], badge: 'sub' },
  { group: 'org', key: 'hr', icon: '', label: 'HR management', roles: ['ADMIN', 'HR', ...BOSS] },
  { group: 'org', key: 'contributions', icon: '', label: 'Church income', roles: [...DESK, 'SUBCITY'], optional: 'contributions' },
  { group: 'org', key: 'cashier', icon: '', label: 'Cashier', roles: ['CASHIER', 'ADMIN'], optional: 'idpay' },
  { group: 'org', key: 'charity', icon: '', label: 'Charity requests', roles: [...DESK, 'SUBCITY'] },
  { group: 'org', key: 'churches', icon: '', label: 'Churches', roles: [...DESK, 'HR'] },
  { group: 'admin', key: 'departments', icon: '', label: 'Departments', roles: ['ADMIN', ...BOSS, 'SUBCITY'], subLabel: 'My departments' },
  { group: 'admin', key: 'unitstaff', icon: '', label: 'My staff', roles: ['HR', 'DEPARTMENT'], headOnly: true },
  { group: 'admin', key: 'substaff', icon: '', label: 'Department staff', roles: ['SUBCITY'] },
  { group: 'admin', key: 'users', icon: '', label: 'Users', roles: ['ADMIN', ...BOSS] },
  { group: 'admin', key: 'audit', icon: '', label: 'Audit log', roles: ['ADMIN', ...BOSS] },
  { group: 'admin', key: 'settings', icon: '', label: 'Settings', roles: ['ADMIN', ...BOSS] },
  { group: 'me', key: 'account', icon: '', label: 'My account', roles: [...DESK, 'DEPARTMENT', 'SUBCITY', 'HR'] },
]
/** Switching language reloads the page; remember where the person was so they come back to the same place. */
const readView = () => { try { const v = JSON.parse(sessionStorage.getItem('view') || 'null'); if (v && (v.page === 'employees' || v.page === 'workforce')) v.page = 'hr'; return v } catch { return null } }
const saveView = v => { try { v ? sessionStorage.setItem('view', JSON.stringify(v)) : sessionStorage.removeItem('view') } catch { /* private mode */ } }
/** Every page and case has its own link (#/cases/12), so Back works and a link can be sent to a colleague. */
const parseHash = () => { const m = /^#\/([a-z]+)(?:\/(\d+))?$/.exec(location.hash); return m ? { page: m[1], openId: m[2] ? Number(m[2]) : null } : null }
const toHash = (page, openId) => (page ? '#/' + page + (page === 'cases' && openId ? '/' + openId : '') : '')
const GROUP = { work: 'Cases', news: 'News', org: 'Churches and people', admin: 'Administration', me: '' }
const HOME = { ADMIN: 'dashboard', DEPARTMENT: 'inbox', RECEPTION: 'queue', OFFICER: 'cases', SUBCITY: 'cases', SERA_ASKIYAJIE: 'inbox', PAPAS: 'inbox', CASHIER: 'cashier', HR: 'hr' }

export default function App() {
  const [user, setUser] = useState(null)
  const brand = useBrandName()
  const [ready, setReady] = useState(false)
  const [, langTick] = useState(0)   // bumped when the language is switched, so every screen draws again in the new language
  const [meErr, setMeErr] = useState('')   // the account could not be loaded although the person is signed in
  const [page, setPage] = useState(() => (new URLSearchParams(location.search).get('emp') ? 'hr' : localStorage.getItem('token') ? parseHash()?.page || readView()?.page || null : null))
  const [openId, setOpenId] = useState(() => (localStorage.getItem('token') ? (parseHash() ? parseHash().openId : readView()?.openId) || null : null))
  // on a phone or tablet the menu is a sideways strip: keep the open page's button in view
  useEffect(() => {
    if (!window.matchMedia('(max-width:1024px)').matches) return
    const nav = document.querySelector('.navlist'), on = nav && nav.querySelector('.nav.on')
    if (on) nav.scrollTo({ left: on.offsetLeft - 16 })
  }, [page, user])
  const [optsReady, setOptsReady] = useState(false)
  const [fresh, setFresh] = useState(null)
  const [query, setQuery] = useState('')
  const [unread, setUnread] = useState(0)
  const [granted, setGranted] = useState({}) // pages the administrator opened to a role that does not have them by default
  const [rulesOff, setRulesOff] = useState({}) // actions the administrator switched off, per role and page (Settings → Role permissions)
  const [hidden, setHidden] = useState({}) // pages the administrator switched off for a role (Settings → Who sees what)
  const [counts, setCounts] = useState({ general: 0, subCity: 0 })
  const [track, setTrack] = useState(() => location.hash === '#track')
  const [verify, setVerify] = useState(() => (location.hash.startsWith('#verify') ? decodeURIComponent(location.hash.slice(8)) : null))
  const [ring, setRing] = useState(false)
  const [features, setFeatures] = useState({})   // optional features the administrator has switched on
  const [toast, setToast] = useState(null)
  const [newKey, setNewKey] = useState(0)
  const lastUnread = useRef(0)
  const [signIn, setSignIn] = useState(() => !!new URLSearchParams(location.search).get('emp'))
  const [focusEmp, setFocusEmp] = useState(() => new URLSearchParams(location.search).get('emp'))

  useEffect(() => { if (user && !user.mustChangePassword) api('/permissions').then(r => { FLOW.perm = r; langTick(n => n + 1) }).catch(() => {}) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user && !user.mustChangePassword) api('/permissions/pages').then(setGranted).catch(() => {}) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user && !user.mustChangePassword) api('/permissions/rules').then(r => setRulesOff(r.off || {})).catch(() => {}) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user && !user.mustChangePassword) api('/menu-access').then(setHidden).catch(() => {}) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user && !user.mustChangePassword) api('/case-routing').then(r => { FLOW.seraFinal = !!r.seraFinal; FLOW.receptionDirect = r.receptionDirect !== false; langTick(n => n + 1) }).catch(() => {}) }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user && !user.mustChangePassword && ['ADMIN', 'OFFICER', 'SERA_ASKIYAJIE', 'PAPAS', 'SUBCITY'].includes(user.role)) api('/contributions/settings').then(s => setFeatures(f => ({ ...f, contributions: !!s.enabled }))).catch(() => {}) }, [user])
  useEffect(() => { if (user && !user.mustChangePassword && ['ADMIN', 'OFFICER', 'RECEPTION', 'SERA_ASKIYAJIE', 'PAPAS', 'CASHIER', 'HR'].includes(user.role)) api('/idcard/settings').then(s => setFeatures(f => ({ ...f, idpay: !!s.enabled, cover: !!s.officerCovers }))).catch(() => {}) }, [user])
  useEffect(() => { if (user) saveView({ page, openId }) }, [user, page, openId])

  // page -> address bar (each move adds a history entry, so the Back button works)
  useEffect(() => {
    if (!user || !page) return
    const h = toHash(page, openId)
    if (location.hash !== h) location.hash = h
  }, [user, page, openId])
  // address bar -> page (Back/Forward, or a pasted link)
  useEffect(() => {
    if (!user) return
    const on = () => {
      const v = parseHash(); if (!v) return
      setPage(v.page); setOpenId(v.openId); setFresh(null)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [user])

  // the dropdown lists (issue types, kefle ketema) come from Settings
  useEffect(() => {
    if (!user) { setOptsReady(false); return }
    api('/options').then(applyOptions).catch(() => {}).finally(() => setOptsReady(true))
  }, [user])

  useEffect(() => {
    const h = () => langTick(n => n + 1)
    window.addEventListener('calchange', h)
    return () => window.removeEventListener('calchange', h)
  }, [])

  useEffect(() => onLang(() => {
    langTick(n => n + 1)
    if (localStorage.getItem('token')) api('/options').then(applyOptions).catch(() => {}).finally(() => langTick(n => n + 1))
  }), [])

  useEffect(() => {
    if (!localStorage.getItem('token')) return setReady(true)
    const load = () => api('/auth/me').then(u => setUser(withDept(u))).catch(x => { if (localStorage.getItem('token')) setMeErr(x.message || 'Could not load your account.') }).finally(() => setReady(true))
    window.__retryMe = () => { setMeErr(''); load() }
    load()
  }, [])

  const refreshUnread = useCallback(async () => {
    try {
      const { count, general, subCity } = await api('/notifications/unread-count')
      setCounts({ general, subCity })
      if (count > lastUnread.current) {
        // something new arrived: pop a short message and ring the bell
        const r = await api('/notifications?unread=true&size=1').catch(() => null)
        if (r?.items?.[0]) { setToast(r.items[0]); setRing(true); setTimeout(() => setRing(false), 1200) }
      }
      lastUnread.current = count
      setUnread(count)
    } catch { /* a missed poll is fine, the next one will catch up */ }
  }, [])

  // check for news every 90 seconds while the tab is visible and the screen is being used (every call costs server time, and the hosting plan is limited)
  useEffect(() => {
    if (!user) return
    refreshUnread()
    const t = setInterval(() => {
      const idle = Date.now() - (Number(localStorage.getItem('lastActive')) || Date.now())
      if (!document.hidden && idle < 5 * 60000) refreshUnread()
    }, 90000)
    const vis = () => { if (!document.hidden) refreshUnread() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis) }
  }, [user, refreshUnread])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    const h = () => { history.replaceState(null, '', location.pathname); saveView(null); setUser(null); setPage(null); setOpenId(null); setFresh(null); lastUnread.current = 0; setUnread(0); notify(t('Your session has ended. Please sign in again.'), 'info') }
    window.addEventListener('session-expired', h)
    return () => window.removeEventListener('session-expired', h)
  }, [])

  // Signed in but away from the screen: after IDLE_MINUTES without a click, key or touch, sign out. Working keeps the session alive.
  useEffect(() => {
    if (!user) return
    const KEY = 'lastActive', LIMIT = IDLE_MINUTES * 60000
    const mark = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch { /* ignore */ } }
    let lastMark = 0, warned = false
    const touch = () => { const n = Date.now(); if (n - lastMark > 5000) { lastMark = n; warned = false; mark() } }
    mark()
    const events = ['mousedown', 'mousemove', 'keydown', 'touchstart', 'scroll', 'wheel']
    events.forEach(e => window.addEventListener(e, touch, { passive: true }))
    const timer = setInterval(() => {
      const last = Number(localStorage.getItem(KEY)) || Date.now() // other tabs count too
      const idle = Date.now() - last
      if (idle >= LIMIT) { clearInterval(timer); logout(); notify(t('You were signed out because the screen was not used for {n} minutes. Please sign in again.', { n: IDLE_MINUTES }), 'info') }
      else if (idle >= LIMIT - 60000 && !warned) { warned = true; notify(t('You will be signed out in 1 minute because the screen is not being used. Move the mouse or press a key to stay signed in.'), 'info') }
    }, 15000)
    return () => { clearInterval(timer); events.forEach(e => window.removeEventListener(e, touch)) }
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  const logout = () => { history.replaceState(null, '', location.pathname); saveView(null); try { sessionStorage.removeItem('newcase-draft'); sessionStorage.removeItem('draft') } catch { /* private mode */ } localStorage.removeItem('token'); forgetKept(); setUser(null); setPage(null); setOpenId(null); setFresh(null); lastUnread.current = 0; setUnread(0) }
  const go = key => { setOpenId(null); setFresh(null); setQuery(''); setPage(key) }
  const openCase = (id, isNew = false, failed = []) => { setOpenId(id); setFresh(isNew ? { failed } : null); setPage('cases') }
  const seeAll = q => { setOpenId(null); setFresh(null); setQuery(q); setPage('cases') }

  if (!ready || (user && !optsReady)) return <div className="center">Loading…</div>
  if (verify !== null) return <VerifyLetter start={verify} onBack={() => { setVerify(null); history.replaceState(null, '', location.pathname) }} />
  if (!user && track) return <TrackCase onBack={() => { setTrack(false); history.replaceState(null, '', location.pathname) }} />
  if (!user && meErr) return (
    <div className="card" style={{ maxWidth: 520, margin: '12vh auto', padding: 24 }}>
      <h2>{t('Your account could not be opened')}</h2>
      <p>{meErr}</p>
      <p className="hint">{t('You are still signed in. This is usually a slow connection. Try again.')}</p>
      <div className="iact"><button className="btn" onClick={() => window.__retryMe()}>{t('Try again')}</button> <button className="btn ghost" onClick={() => { localStorage.removeItem('token'); setMeErr(''); location.reload() }}>{t('Sign in again')}</button></div>
    </div>
  )
  if (!user) return signIn
    ? <Login onBack={() => setSignIn(false)} onTrack={() => setTrack(true)} onLogin={(t, u) => { localStorage.setItem('token', t); setUser(withDept(u)) }} />
    : <Landing onLogin={() => setSignIn(true)} onTrack={() => setTrack(true)} onVerify={() => setVerify('')} />

  if (user.mustChangePassword) return <ForcePassword user={user} onDone={setUser} onLogout={logout} />
  const items = NAV.filter(n => (n.roles.includes(user.role) || (user.hrAccess && n.roles.includes('HR')) || (user.canNotice && n.key === 'notices') || (user.canBulk && n.key === 'bulksms') || (user.canRegister && n.key === 'new') || (user.canAnnounce && n.key === 'announce') || (user.canLog && n.key === 'msglog') || (granted[user.role] || []).includes(n.key) || (n.key === 'cashier' && user.role === 'OFFICER' && features.cover)) && (!n.optional || features[n.optional] || (n.key === 'cashier' && user.role === 'CASHIER')) && (!n.headOnly || user.unitHead) && (n.key === 'account' || !(hidden[user.role] || []).includes(n.key)) && !((rulesOff[user.role] || {})[n.key === 'new' ? 'cases' : n.key] || []).includes(n.key === 'new' ? 'create' : 'view'))
  const current = items.some(n => n.key === page) ? page : (items.some(n => n.key === HOME[user.role]) ? HOME[user.role] : (items[0] || {}).key)

  return (
    <div className="shell">
      <aside>
        <div className="topline">
          <div className="brand"><img src="/logo.png" alt="Ethiopian Orthodox Tewahedo Church" /><div className="bt">{brand.name}<small>{brand.org}</small></div></div>
          <div className="aside-foot">
            <div className="me"><b>{user.fullName}</b><small>{ROLES[user.role]}{user.departmentName ? ' · ' + user.departmentName : ''}{user.subCity ? ' · ' + user.subCity : ''}</small></div>
            <button className="nav" onClick={logout}>↩ Log out</button>
          </div>
        </div>
        <nav className="navlist">
          {items.map((n, i) => (
            <Fragment key={n.key}>
            {n.group !== items[i - 1]?.group && GROUP[n.group] && <div className="navhead">{t(GROUP[n.group])}</div>}
            <a href={'#/' + n.key} className={'nav' + (current === n.key ? ' on' : '')} onClick={e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; e.preventDefault(); go(n.key) }}>
              <span className="nlabel">{user.role === 'SUBCITY' && n.subLabel ? n.subLabel : n.label}</span>
              {n.badge === true && (isFull(user.role) ? counts.general : unread) > 0 && <span className="nbadge">{Math.min(isFull(user.role) ? counts.general : unread, 99)}</span>}
              {n.badge === 'sub' && counts.subCity > 0 && <span className="nbadge sub">{Math.min(counts.subCity, 99)}</span>}
            </a>
            </Fragment>
          ))}
        </nav>
      </aside>
      <main>
        <SyncBar me={user} />
        <div className="topbar">
          {user.role !== 'HR' && <SearchBar onOpen={id => openCase(id)} onSeeAll={seeAll} />}
          <div className="tbspace">
            <Prefs />
            <Bell unread={unread} ring={ring} onOpenCase={id => openCase(id)} onSeeAll={() => go('notifications')} onChanged={refreshUnread} />
          </div>
        </div>
        <ErrorBoundary key={current}>
        {current === 'dashboard' && <Dashboard me={user} onOpen={openCase} goNew={() => go('new')} go={go} />}
        {current === 'inbox' && <Inbox me={user} onOpen={openCase} />}
        {current === 'announce' && <Announcements me={user} />}
        {current === 'notices' && <Notices />}
        {current === 'bulksms' && <BulkSms />}
        {current === 'people' && <People onOpen={id => openCase(id)} />}
        {current === 'msglog' && <MessageLog onOpen={id => openCase(id)} />}
        {current === 'charity' && <Charity me={user} />}
        {current === 'contributions' && <Contributions me={user} />}
        {current === 'queue' && <Queue onOpen={openCase} goNew={() => go('new')} />}
        {current === 'cases' && <Cases me={user} openId={openId} setOpenId={id => { setOpenId(id); setFresh(null) }} goNew={() => go('new')} fresh={fresh} initialQuery={query} />}
        {current === 'new' && <NewCase key={newKey} me={user} onQueued={() => setNewKey(k => k + 1)} onCreated={(id, failed) => openCase(id, true, failed)} goChurches={() => go('churches')} />}
        {current === 'summary' && <Summary me={user} onOpen={id => openCase(id)} onGo={go} />}
        {current === 'notifications' && <Notifications channel={isFull(user.role) ? 'GENERAL' : null} onOpen={id => openCase(id)} onChanged={refreshUnread} />}
        {current === 'subinbox' && <Notifications channel="SUBCITY" onOpen={id => openCase(id)} onChanged={refreshUnread} />}
        {current === 'audit' && <AuditLog />}
        {current === 'churches' && <Churches me={user} />}
        {current === 'cashier' && <Cashier me={user} enabled={features.idpay} />}
        {current === 'hr' && <Hr me={user} features={features} focus={focusEmp} onFocusDone={() => { setFocusEmp(null); history.replaceState(null, '', location.pathname) }} onSeeCases={seeAll} onOpenCase={id => openCase(id)} />}
        {current === 'departments' && <Departments me={user} />}
        {current === 'substaff' && <SubCityStaff />}
        {current === 'unitstaff' && <UnitStaff me={user} />}
        {current === 'settings' && <Settings nav={NAV} me={user} onAccess={setHidden} onGranted={setGranted} onRules={setRulesOff} />}
        {current === 'users' && <Users me={user} />}
        {current === 'account' && <Account me={user} onUser={setUser} />}
        </ErrorBoundary>
      </main>
      {toast && (
        <div className="toast" role="status" onClick={() => { setToast(null); if (toast.caseId) openCase(toast.caseId) }}>
          <span className="nicon"><Icon name="bell" size={16} /></span>
          <span><b>{toast.title}</b><small>{toast.body}</small></span>
        </div>
      )}
    </div>
  )
}
