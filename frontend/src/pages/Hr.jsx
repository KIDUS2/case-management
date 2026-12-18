import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { isFull } from '../ui.js'
import Employees from './Employees.jsx'
import Workforce from './Workforce.jsx'
import Transfers from './Transfers.jsx'
import Vacancies from './Vacancies.jsx'
import Monitoring from './Monitoring.jsx'
import Positions from './Positions.jsx'
import { t } from '../i18n.js'

const readTab = () => { try { return sessionStorage.getItem('hrTab') } catch { return null } }
const saveTab = v => { try { sessionStorage.setItem('hrTab', v) } catch { /* private mode */ } }

/** One home for everything about the people who serve: the directory and the payroll. */
export default function Hr({ me, features, focus, onFocusDone, onSeeCases, onOpenCase }) {
  const admin = isFull(me.role)
  const tabs = [
    { key: 'people', icon: '', label: 'Employees', hint: 'Directory and profiles' },
    ...((['ADMIN', 'HR', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) || me.hrAccess) ? [{ key: 'transfers', icon: '', label: 'Transfers', hint: 'Move people between churches' }] : []),
    ...((['ADMIN', 'HR', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) || me.hrAccess) ? [{ key: 'vacancies', icon: '', label: 'Open places', hint: 'Empty positions' }] : []),
    ...((['ADMIN', 'HR', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) || me.hrAccess) ? [{ key: 'monitoring', icon: '', label: 'Monitoring', hint: 'Evaluations and follow-up' }] : []),
    ...((['ADMIN', 'HR'].includes(me.role) || me.hrAccess) ? [{ key: 'positions', icon: '', label: 'Positions', hint: 'Choices for position' }] : []),
    ...(admin ? [{ key: 'payroll', icon: '', label: 'Staff & payroll', hint: 'By church and sub-city' }] : []),
  ]
  const [tab, setTab] = useState(() => (focus ? 'people' : tabs.some(x => x.key === readTab()) ? readTab() : 'people'))
  const seeTransfers = (['ADMIN', 'HR', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) || me.hrAccess)
  const [sum, setSum] = useState(null)
  useEffect(() => {
    if (!seeTransfers) return
    Promise.all([api('/transfers/headcount'), api('/transfers/pending-count')]).then(([h, p]) => setSum({
      people: h.reduce((n, r) => n + r.employees, 0), churches: h.length, empty: h.filter(r => r.employees === 0).length, waiting: p.count,
    })).catch(() => {})
  }, [seeTransfers, tab])
  const pick = k => { setTab(k); saveTab(k) }

  return (
    <div className="hr">
      <header className="hr-band">
        <div className="hr-title">
          <span className="hr-mark" aria-hidden="true"></span>
          <div><h1>{t('HR management')}</h1><p>{t('Everyone who serves in the diocese: who they are, where they serve, what they are paid and what cases they are part of.')}</p></div>
        </div>
        <div className="hr-tabs" role="tablist" aria-label={t('HR management')}>
          {tabs.map(x => (
            <button key={x.key} role="tab" aria-selected={tab === x.key} className={'hr-tab' + (tab === x.key ? ' on' : '')} onClick={() => pick(x.key)}>
              <span className="hr-ti" aria-hidden="true">{x.icon}</span>
              <span className="hr-tt"><b>{t(x.label)}</b><small>{t(x.hint)}</small></span>
            </button>
          ))}
        </div>
      </header>
      {sum && (
        <div className="hr-sum">
          <div><b>{sum.people}</b><span>{t('Employees')}</span></div>
          <div><b>{sum.churches}</b><span>{t('Churches')}</span></div>
          <div className={sum.empty ? 'warn' : ''}><b>{sum.empty}</b><span>{t('Churches with no employee')}</span></div>
          <button className={sum.waiting ? 'warn' : ''} onClick={() => pick('transfers')}><b>{sum.waiting}</b><span>{t('Transfers waiting')}</span></button>
        </div>
      )}
      <div className="hr-body" role="tabpanel">
        {tab === 'people' && <Employees me={me} focus={focus} onFocusDone={onFocusDone} onSeeCases={onSeeCases} onOpenCase={onOpenCase} />}
        {tab === 'vacancies' && <Vacancies me={me} />}
        {tab === 'transfers' && <Transfers me={me} />}
        {tab === 'monitoring' && <Monitoring me={me} />}
        {tab === 'positions' && <Positions />}
        {tab === 'payroll' && admin && <Workforce onOpenEmployees={() => pick('people')} />}
      </div>
    </div>
  )
}
