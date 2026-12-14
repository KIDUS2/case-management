import QRCode from 'qrcode'
import { isEC, ecText } from './ethcal.js'
import { getLang } from './i18n.js'

export const LETTER_KINDS = {
  EMPLOYMENT: 'Employment confirmation',
  SERVICE_RECORD: 'Service record',
  GOOD_STANDING: 'Good standing',
  CORRECTION: 'Verified details (replaces wrong information)',
  TRANSFER: 'Transfer letter',
  PROMOTION: 'Promotion letter',
  EXIT: 'Letter on leaving the service',
}

const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const day = d => (d ? (isEC() ? ecText(String(d).slice(0, 10), false) : new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString(getLang() === 'am' ? 'am-ET' : 'en-GB', { day: '2-digit', month: 'long', year: 'numeric' })) : '')

/** The starting text of each kind of letter. The office can change it before issuing. */
export function letterTemplate(kind, e) {
  const name = e.fullName, church = e.churchName, pos = e.position || '', id = e.employeeId ? ` (ID ${e.employeeId})` : ''
  const role = pos ? ` as ${pos}` : ''
  const since = e.hireDate ? ` since ${day(e.hireDate)}` : ''
  const lines = {
    EMPLOYMENT: `This is to confirm that ${name}${id} serves at ${church}${role}${since}.\n\nThis letter is issued at the request of the person named above.`,
    SERVICE_RECORD: `This is to confirm the service record of ${name}${id}. The person serves at ${church}${role}${since}.\n\nThe details above are taken from the diocese records on the date this letter was issued.`,
    GOOD_STANDING: `This is to confirm that ${name}${id}, who serves at ${church}${role}, is in good standing with the diocese on the date this letter was issued.`,
    CORRECTION: `The information given in documents presented by ${name}${id} was checked against the diocese records.\n\nThe correct details are: church ${church}${pos ? ', position ' + pos : ''}${since}.\n\nWhere an earlier document shows different details, the details in this letter are the ones the diocese confirms.`,
  }
  return lines[kind] || ''
}

export const checkLink = code => `${location.origin}/#verify/${code}`

/** Prints the letter from a hidden frame. The QR code and the code open the public check page. */
export async function printLetter(l) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const w = frame.contentWindow
  const qr = await QRCode.toDataURL(checkLink(l.code), { margin: 0, width: 240, errorCorrectionLevel: 'M' })
  let org = 'Addis Ababa Diocese', orgAm = 'የአዲስ አበባ ሀገረ ስብከት'
  try { const b = await (await fetch('/api/public/brand')).json(); org = b.org || org; orgAm = b.orgAm || orgAm } catch { /* names stay */ }
  let logo = ''
  try { const bl = await (await fetch('/ewtc-logo.png')).blob(); logo = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(bl) }) } catch { /* no logo */ }
  const am = getLang() === 'am'
  const title = LETTER_KINDS[l.kind] || 'Letter'
  w.document.open()
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(l.code)}</title><style>
  @page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;font-family:"Noto Serif Ethiopic",Georgia,"Nyala",serif;color:#1d2433}
  .pg{width:210mm;min-height:297mm;padding:18mm 20mm;position:relative}
  .pg:before{content:"";position:absolute;inset:8mm;border:.6mm double #6a2626;pointer-events:none}
  .hd{display:flex;gap:6mm;align-items:center;border-bottom:.5mm solid #c9a227;padding-bottom:5mm}
  .hd img{width:20mm;height:20mm;object-fit:contain}.hd b{display:block;font-size:17pt;color:#4a1a1a}.hd span{font-size:11pt;color:#555}
  h1{font-size:15pt;text-align:center;margin:10mm 0 6mm;letter-spacing:.02em;color:#4a1a1a}
  .meta{display:flex;justify-content:space-between;font-size:10.5pt;color:#444;margin-bottom:8mm}
  .to{margin-bottom:6mm;font-size:11.5pt}
  .body{font-size:12pt;line-height:1.7;white-space:pre-wrap;min-height:70mm}
  .who{margin:8mm 0;padding:4mm 5mm;background:#faf4e2;border-left:1.2mm solid #c9a227;font-size:11pt;line-height:1.6}
  .ft{position:absolute;left:20mm;right:20mm;bottom:16mm;display:flex;gap:6mm;align-items:flex-end;border-top:.4mm solid #bbb;padding-top:4mm}
  .ft img{width:28mm;height:28mm}.ft .t{font-size:9.5pt;color:#444;line-height:1.5;flex:1}.ft .code{font-family:Consolas,monospace;font-size:13pt;letter-spacing:.08em;color:#111;font-weight:700}
  .sig{width:55mm;text-align:center;font-size:10pt;border-top:.4mm solid #333;padding-top:2mm}
  </style></head><body><div class="pg">
  <div class="hd">${logo ? `<img src="${logo}">` : ''}<div><b>${esc(am ? orgAm : org)}</b><span>${esc(am ? org : orgAm)}</span></div></div>
  <h1>${esc(title)}</h1>
  <div class="meta"><span>${am ? 'ቁጥር' : 'Ref'}: ${esc(l.code)}</span><span>${esc(day(l.issuedAt))}</span></div>
  ${l.addressee ? `<div class="to">${am ? 'ለ' : 'To'}: <b>${esc(l.addressee)}</b></div>` : ''}
  <div class="body">${esc(l.body)}</div>
  <div class="who"><b>${esc(l.personName)}</b>${l.employeeId ? ` · ID ${esc(l.employeeId)}` : ''}<br>${esc(l.churchName || '')}${l.position ? ' · ' + esc(l.position) : ''}${l.validUntil ? `<br>${am ? 'የሚያገለግለው እስከ' : 'Valid until'}: ${esc(day(l.validUntil))}` : ''}</div>
  <div style="display:flex;justify-content:flex-end;margin-top:14mm"><div class="sig">${esc(l.issuedBy)}</div></div>
  <div class="ft"><img src="${qr}"><div class="t">${am ? 'ይህን ደብዳቤ ትክክለኛነት ለማረጋገጥ QR ኮዱን ይቃኙ ወይም ኮዱን ያስገቡ፦' : 'To check that this letter is genuine, scan the QR code or enter this code on the diocese website:'}<div class="code">${esc(l.code)}</div></div></div>
  </div></body></html>`)
  w.document.close()
  setTimeout(() => { try { w.focus(); w.print() } catch { /* the person can print from the preview */ } setTimeout(() => frame.remove(), 60000) }, 400)
  return true
}
