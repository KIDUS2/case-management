import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { fmtDate } from '../ui.js'
import { askText, askConfirm } from '../dialog.js'
import { money, KIND, METHOD, BILL_STATE } from '../components/IdPayCard.jsx'

/** The office checks mobile-banking and bank-transfer references before an ID card can be issued. */
export default function IdPayments({ me }) {
  const [status, setStatus] = useState('CHECKING')
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [v, setV] = useState(0)
  useEffect(() => { api('/idcard/bills?status=' + status).then(d => { setList(d); setErr('') }).catch(e => setErr(e.message)) }, [status, v])
  const act = async fn => { try { await fn(); setV(x => x + 1) } catch (x) { setErr(x.message) } }
  const confirm = b => act(async () => {
    if (!(await askConfirm(t('Is the reference {r} on the account statement, with the amount {a}?', { r: b.reference, a: money(b.amount) }), { title: t('Confirm the payment'), confirmText: t('Yes, confirm') }))) return
    await api(`/idcard/bills/${b.id}/confirm`, { method: 'POST' })
  })
  const reject = b => act(async () => {
    const why = await askText(t('Why is the payment not accepted?'), { title: t('Not accepted') })
    if (why) await api(`/idcard/bills/${b.id}/reject`, { method: 'POST', body: { reason: why } })
  })
  return (
    <>
      <p className="muted">{t('Check each mobile-banking or bank-transfer reference against the account statement. Only then is the card released.')}</p>
      {err && <div className="err">{err}</div>}
      <div className="xf-grid" style={{ margin: '10px 0' }}>
        <div><label>{t('Status')}</label><select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="CHECKING">{t('Payment is being checked')}</option><option value="PENDING">{t('Waiting for payment')}</option><option value="PAID">{t('Paid')}</option><option value="ALL">{t('All')}</option></select></div>
      </div>
      <div className="card list">
        {list && list.length === 0 && <p className="muted">{t('Nothing here.')}</p>}
        {(list || []).map(b => (
          <div className="ltr-row" key={b.id}>
            <div><b>{b.personName}</b> · {t(KIND[b.kind])} · {money(b.amount)} <span className={'badge ' + BILL_STATE[b.status][0]}>{t(BILL_STATE[b.status][1])}</span>
              <small className="muted" style={{ display: 'block' }}>{b.code} · {b.method ? t(METHOD[b.method]) + ' · ' : ''}{b.reference || ''}{b.paidOn ? ' · ' + fmtDate(b.paidOn) : ''}{b.payerName ? ' · ' + b.payerName : ''} · {b.submittedBy ? t('entered by {u}', { u: b.submittedBy }) : fmtDate(b.requestedAt)}{b.issuedAt ? ' · ' + t('card issued') : ''}</small></div>
            {b.status === 'CHECKING' && <div className="iact">
              <button className="btn sm" disabled={b.submittedBy === me.username && me.role !== 'ADMIN'} title={b.submittedBy === me.username && me.role !== 'ADMIN' ? t('Someone else must confirm a payment you entered.') : ''} onClick={() => confirm(b)}>{t('Confirm')}</button>
              <button className="btn ghost sm" onClick={() => reject(b)}>{t('Not accepted')}</button></div>}
          </div>))}
      </div>
    </>
  )
}
