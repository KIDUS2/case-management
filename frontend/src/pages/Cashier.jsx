import { useEffect, useMemo, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { fmtDate, fmtDayFull, todayStr } from '../ui.js'
import { money, KIND, METHOD } from '../components/IdPayCard.jsx'
import { printIdSlip } from '../idslip.js'

const person = b => ({ fullName: b.personName, employeeId: b.employeeId, churchName: '' })

/** The teller's window. The service officer made the bill; the person comes here, pays, and leaves with a receipt. */
export default function Cashier({ me, enabled }) {
  const [tab, setTab] = useState('PENDING')
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [open, setOpen] = useState(null)       // the bill whose payment is being written down
  const [pay, setPay] = useState({ method: 'CASH', reference: '', payerName: '', paidOn: todayStr(), note: '' })
  const [busy, setBusy] = useState(false)
  const [v, setV] = useState(0)
  // ask for bills only once ID card payment is known to be switched on (otherwise the server answers 404)
  useEffect(() => { if (!enabled) return; api('/idcard/bills?status=' + tab).then(d => { setList(d); setErr('') }).catch(e => setErr(e.message)) }, [tab, v, enabled])
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase()
    return (list || []).filter(b => !k || [b.code, b.personName, b.employeeId, b.reference].some(x => String(x || '').toLowerCase().includes(k)))
  }, [list, q])
  const start = b => { setOpen(b.id); setOk(''); setPay({ method: 'CASH', reference: '', payerName: b.personName || '', paidOn: todayStr(), note: '' }) }
  const submit = async (ev, b) => {
    ev.preventDefault(); setBusy(true); setErr(''); setOk('')
    try {
      await api(`/idcard/bills/${b.id}/pay`, { method: 'POST', body: pay })
      setOpen(null); setOk(t('Payment recorded for {c}. Give the person the receipt.', { c: b.code })); setV(x => x + 1)
      const fresh = (await api('/idcard/bills?status=PAID')).find(x => x.id === b.id)
      if (fresh) await printIdSlip('receipt', fresh, person(fresh))
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (enabled === false) return (
    <>
      <div className="head"><div><h1>{t('Cashier')}</h1></div></div>
      <p className="empty">{t('ID card payment is switched off. Ask the administrator.')}</p>
    </>
  )
  return (
    <>
      <div className="head"><div><h1>{t('Cashier')}</h1>
        <p className="muted">{t('Find the bill by its code or the name, take the payment, and give the person the receipt.')}</p></div></div>
      {err && <div className="err">{err}</div>}{ok && <div className="okmsg">{ok}</div>}
      <div className="lbar">
        <div className="tabs" style={{ margin: 0 }}>
          <button className={'chip' + (tab === 'PENDING' ? ' on' : '')} onClick={() => setTab('PENDING')}>{t('Waiting for payment')}</button>
          <button className={'chip' + (tab === 'PAID' ? ' on' : '')} onClick={() => setTab('PAID')}>{t('Paid')}</button>
        </div>
        <input style={{ flex: '1 1 220px', maxWidth: 360 }} value={q} onChange={e => setQ(e.target.value)} placeholder={t('Bill code, name or ID')} aria-label={t('Search')} />
      </div>
      <div className="card list">
        {list && shown.length === 0 && <p className="muted">{t('Nothing here.')}</p>}
        {shown.map(b => (
          <div className="ltr-row" key={b.id} style={{ display: 'block' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div><b>{b.personName}</b> · {t(KIND[b.kind])} · <b>{money(b.amount)}</b>
                <small className="muted" style={{ display: 'block' }}>{b.code}{b.employeeId ? ' · ID ' + b.employeeId : ''}{b.status === 'PAID' ? ' · ' + t(METHOD[b.method] || '') + ' ' + (b.reference || '') + ' · ' + fmtDayFull(String(b.paidOn).slice(0, 10)) : ' · ' + fmtDate(b.requestedAt)}{b.issuedAt ? ' · ' + t('card issued') : ''}</small></div>
              {b.status === 'PENDING' && open !== b.id && <button className="btn sm" onClick={() => start(b)}>{t('Take the payment')}</button>}
              {b.status === 'PAID' && <button className="btn ghost sm" onClick={() => printIdSlip('receipt', b, person(b))}>{t('Print the receipt')}</button>}
            </div>
            {open === b.id && <form onSubmit={ev => submit(ev, b)}>
              <div className="xf-grid">
                <div><label>{t('How was it paid?')}</label><select value={pay.method} onChange={ev => setPay({ ...pay, method: ev.target.value })}>{Object.entries(METHOD).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></div>
                <div><label>{pay.method === 'CASH' ? t('Receipt number') : t('Transaction reference')}</label><input required minLength={3} maxLength={80} value={pay.reference} onChange={ev => setPay({ ...pay, reference: ev.target.value })} /></div>
                <div><label>{t('Date paid')}</label><DateInput max={todayStr()} required value={pay.paidOn} onChange={ev => setPay({ ...pay, paidOn: ev.target.value })} /></div>
                <div><label>{t('Name of the person who paid')}</label><input maxLength={120} value={pay.payerName} onChange={ev => setPay({ ...pay, payerName: ev.target.value })} /></div>
              </div>
              <p className="muted" style={{ margin: '6px 0' }}>{t('Amount to receive')}: <b>{money(b.amount)}</b></p>
              <div className="iact"><button className="btn sm" disabled={busy}>{busy ? t('Saving…') : t('Record the payment and print the receipt')}</button>
                <button type="button" className="btn ghost sm" onClick={() => setOpen(null)}>{t('Cancel')}</button></div>
            </form>}
          </div>))}
      </div>
    </>
  )
}
