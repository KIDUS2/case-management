import { getLang, t } from './i18n.js'
import { fmtDate, fmtDayFull } from './ui.js'

const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const birr = n => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('Birr')
const KIND = { FIRST: 'First card', RENEWAL: 'Renewal (new 5 years)', REPLACEMENT: 'Replacement (lost or damaged)' }
const METHOD = { CASH: 'Cash at the office', MOBILE_BANKING: 'Mobile banking', BANK_TRANSFER: 'Bank transfer' }

/**
 * Prints the paper for an ID card fee, like the slip a service desk gives you.
 * mode 'bill'    : what to pay, where, and the code to quote. Take it to the cashier or the bank.
 * mode 'receipt' : proof that the fee was paid, with the receipt or transaction number.
 */
export async function printIdSlip(mode, b, e, payTo) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const w = frame.contentWindow
  let org = 'Addis Ababa Diocese', orgAm = 'የአዲስ አበባ ሀገረ ስብከት'
  try { const r = await (await fetch('/api/public/brand')).json(); org = r.org || org; orgAm = r.orgAm || orgAm } catch { /* names stay */ }
  let logo = ''
  try { const bl = await (await fetch('/ewtc-logo.png')).blob(); logo = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(bl) }) } catch { /* no logo */ }
  const am = getLang() === 'am'
  const receipt = mode === 'receipt'
  const row = (k, v) => v ? `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>` : ''
  w.document.open()
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(b.code)}</title><style>
  @page{size:A5 landscape;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;font-family:"Noto Serif Ethiopic",Georgia,"Nyala",serif;color:#1d2433}
  .pg{width:210mm;height:148mm;padding:12mm 16mm;position:relative}.pg:before{content:"";position:absolute;inset:5mm;border:.5mm double #6a2626}
  .hd{display:flex;gap:5mm;align-items:center;border-bottom:.5mm solid #c9a227;padding-bottom:3mm}.hd img{width:16mm;height:16mm;object-fit:contain}
  .hd b{display:block;font-size:14pt;color:#4a1a1a}.hd span{font-size:9.5pt;color:#555}
  h1{font-size:14pt;margin:5mm 0 3mm;color:#4a1a1a;display:flex;justify-content:space-between}
  h1 em{font-style:normal;font-family:Consolas,monospace;letter-spacing:.06em}
  table{border-collapse:collapse;width:100%;font-size:11pt}td{padding:1.6mm 0;border-bottom:.2mm solid #ddd}td:first-child{width:52mm;color:#555}
  .amt{margin-top:4mm;font-size:16pt;text-align:right}.amt b{color:#1e5a2e}
  .note{margin-top:3mm;font-size:9.5pt;color:#444;white-space:pre-wrap}
  .sg{position:absolute;left:16mm;right:16mm;bottom:11mm;display:flex;justify-content:space-between;font-size:9.5pt}.sg div{width:58mm;border-top:.3mm solid #333;padding-top:1.5mm;text-align:center}
  .stamp{position:absolute;right:22mm;top:44mm;border:.8mm solid #1e5a2e;color:#1e5a2e;padding:1.5mm 5mm;font-size:18pt;font-weight:700;transform:rotate(-8deg);opacity:.75}
  </style></head><body><div class="pg">
  <div class="hd">${logo ? `<img src="${logo}">` : ''}<div><b>${esc(am ? orgAm : org)}</b><span>${esc(am ? org : orgAm)}</span></div></div>
  <h1><span>${esc(receipt ? t('Payment receipt') : t('Bill for an ID card'))}</span><em>${esc(b.code)}</em></h1>
  <table>
  ${row(t('Name'), e.fullName)}${row(t('Employee ID'), e.employeeId)}${row(t('Church'), e.churchName)}${row(t('What is it for?'), t(KIND[b.kind]))}
  ${receipt ? row(t('How was it paid?'), t(METHOD[b.method] || '')) + row(b.method === 'CASH' ? t('Receipt number') : t('Transaction reference'), b.reference) + row(t('Date paid'), b.paidOn ? fmtDayFull(String(b.paidOn).slice(0, 10)) : '') + row(t('Name of the person who paid'), b.payerName) + row(t('Payment confirmed by'), b.confirmedBy)
    : row(t('Date of the bill'), fmtDate(b.requestedAt)) + row(t('Bill made by'), b.requestedBy)}
  </table>
  <div class="amt">${esc(t('Amount'))}: <b>${esc(birr(b.amount))}</b></div>
  ${!receipt && payTo ? `<div class="note"><b>${esc(t('Pay to'))}:</b> ${esc(payTo)}</div>` : ''}
  ${!receipt ? `<div class="note">${esc(t('Write this code in the transfer note or give it to the cashier: {c}. Bring the receipt or the transaction number back to the office.', { c: b.code }))}</div>` : ''}
  ${receipt ? `<div class="stamp">${esc(t('PAID'))}</div>` : ''}
  <div class="sg"><div>${esc(receipt ? t('Cashier / office') : t('Office'))}</div><div>${esc(t('Person who paid'))}</div></div>
  </div></body></html>`)
  w.document.close()
  setTimeout(() => { try { w.focus(); w.print() } catch { /* print from the preview */ } setTimeout(() => frame.remove(), 60000) }, 400)
}
