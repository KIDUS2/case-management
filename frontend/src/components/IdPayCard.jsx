import { useState } from 'react'
import { api } from '../api.js'
import { t, getLang } from '../i18n.js'
import { fmtDate, fmtDayFull } from '../ui.js'
import { printIdSlip } from '../idslip.js'

export const money = n => Number(n || 0).toLocaleString(getLang() === 'am' ? 'am-ET' : undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('Birr')
export const KIND = { FIRST: 'First card', RENEWAL: 'Renewal (new 5 years)', REPLACEMENT: 'Replacement (lost or damaged)' }
export const METHOD = { CASH: 'Cash at the office', MOBILE_BANKING: 'Mobile banking', BANK_TRANSFER: 'Bank transfer' }
export const BILL_STATE = { PENDING: ['s-new', 'Waiting for payment'], CHECKING: ['s-ref', 'Payment is being checked'], PAID: ['s-ok', 'Paid'], CANCELLED: ['s-court', 'Cancelled'] }

/** ID card fee for one employee: bill, how it was paid, the office checking the reference, then the card is issued. */
export default function IdPayCard({ e, state, settings, canWrite, reload, onIssue, setErr }) {
  const [kind, setKind] = useState(e.idExpired ? 'RENEWAL' : 'FIRST')
  const [busy, setBusy] = useState(false)
  if (!state || !state.enabled) return null
  const bills = state.bills || []
  const open = bills.find(b => b.status === 'PENDING' || b.status === 'CHECKING')
  const ready = bills.find(b => b.status === 'PAID' && !b.issuedAt)
  const fee = k => (k === 'FIRST' ? settings?.feeFirst : k === 'RENEWAL' ? settings?.feeRenewal : settings?.feeReplacement)
  const run = async fn => { setBusy(true); setErr(''); try { await fn(); await reload() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  return (
    <div className="card">
      <h2>{t('ID card payment')}</h2>
      {!open && !ready && <>
        <p className="muted">{t('A card is issued after its fee is paid and the payment is confirmed by the office.')}</p>
        {canWrite && <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={kind} onChange={ev => setKind(ev.target.value)}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{t(l)} · {money(fee(k))}</option>)}</select>
          <button className="btn sm" disabled={busy} onClick={() => run(() => api(`/idcard/person/${e.id}/bills`, { method: 'POST', body: { kind } }))}>{t('Make the bill')}</button>
        </div>}
      </>}

      {open && <div className="ltr-row" style={{ display: 'block' }}>
        <b>{open.code}</b> · {t(KIND[open.kind])} · <b>{money(open.amount)}</b> <span className={'badge ' + BILL_STATE[open.status][0]}>{t(BILL_STATE[open.status][1])}</span>
        {open.rejectReason && <p className="err" style={{ margin: '6px 0' }}>{t('The payment was not accepted:')} {open.rejectReason}</p>}
        {open.status === 'PENDING' && <>
          <div className="iact" style={{ margin: '6px 0' }}><button type="button" className="btn ghost sm" onClick={() => printIdSlip('bill', open, e, settings?.payTo)}>{t('Print the bill')}</button></div>
          {settings?.payTo && <p style={{ whiteSpace: 'pre-wrap', margin: '8px 0' }}><b>{t('Pay to')}:</b> {settings.payTo}</p>}
          <p className="muted" style={{ margin: '6px 0' }}>{t('Give the printed bill to the person. They pay at the cashier window and bring back the receipt. The card can be issued once the cashier has recorded the payment.')}</p>
          {canWrite && <div className="iact"><button type="button" className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`/idcard/bills/${open.id}/cancel`, { method: 'POST' }))}>{t('Cancel the bill')}</button></div>}
        </>}
        {open.status === 'CHECKING' && <p className="muted" style={{ margin: '6px 0 0' }}>{t(METHOD[open.method])} · {open.reference} · {open.paidOn ? fmtDayFull(String(open.paidOn).slice(0, 10)) : ''}. {t('The office is checking the reference.')}</p>}
      </div>}

      {ready && <div className="ltr-row" style={{ display: 'block' }}>
        <b>{ready.code}</b> · {t(KIND[ready.kind])} · <span className="badge s-ok">{t('Paid')}</span>
        <small className="muted" style={{ display: 'block' }}>{t(METHOD[ready.method] || '')} {ready.reference || ''} {ready.confirmedBy ? '· ' + t('confirmed by {u}', { u: ready.confirmedBy }) : ''}</small>
        <div className="iact"><button type="button" className="btn ghost sm" onClick={() => printIdSlip('receipt', ready, e)}>{t('Print the receipt')}</button></div>
        {canWrite && <div className="iact"><button className="btn sm" disabled={busy} onClick={() => run(async () => { await api(`/idcard/bills/${ready.id}/issue`, { method: 'POST' }); await onIssue() })}>{t('Issue and print the card')}</button></div>}
      </div>}

      {bills.filter(b => b.issuedAt).length > 0 && <small className="muted" style={{ display: 'block', marginTop: 8 }}>{t('Cards issued')}: {bills.filter(b => b.issuedAt).map(b => `${t(KIND[b.kind])} (${fmtDate(b.issuedAt)})`).join(' · ')}</small>}
    </div>
  )
}
