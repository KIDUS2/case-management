import QRCode from 'qrcode'
import { getLang, t } from './i18n.js'
import { fmtCode, fmtDate } from './ui.js'

const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/**
 * Prints the paper the person takes home: the case number and two ways to follow the case, as QR codes
 * (Telegram, when it is switched on, and the public tracking page).
 */
export async function printCaseSlip(c, telegramUrl) {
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
  const trackUrl = location.origin + '/#track'
  const qrOf = async u => QRCode.toDataURL(u, { margin: 0, width: 300, errorCorrectionLevel: 'M' })
  const tgQr = telegramUrl ? await qrOf(telegramUrl) : ''
  const trQr = await qrOf(trackUrl)
  const who = (c.complainants || []).map(p => p.fullName).join(', ')
  const box = (img, title, text) => `<div class="qr"><img src="${img}"><b>${esc(title)}</b><span>${esc(text)}</span></div>`
  w.document.open()
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(c.code)}</title><style>
  @page{size:A5 landscape;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;font-family:"Noto Serif Ethiopic",Georgia,"Nyala",serif;color:#1d2433}
  .pg{width:210mm;height:148mm;padding:12mm 16mm;position:relative}.pg:before{content:"";position:absolute;inset:5mm;border:.5mm double #6a2626}
  .hd{display:flex;gap:5mm;align-items:center;border-bottom:.5mm solid #c9a227;padding-bottom:3mm}.hd img{width:16mm;height:16mm;object-fit:contain}
  .hd b{display:block;font-size:14pt;color:#4a1a1a}.hd span{font-size:9.5pt;color:#555}
  .code{margin:5mm 0 1mm;font-size:11pt;color:#555}.num{font-family:Consolas,monospace;font-size:30pt;letter-spacing:.12em;color:#4a1a1a;font-weight:700}
  .who{font-size:11pt;margin-top:1mm}
  .row{display:flex;gap:10mm;margin-top:6mm}.qr{width:52mm;text-align:center;font-size:9.5pt}.qr img{width:40mm;height:40mm;display:block;margin:0 auto 2mm}.qr b{display:block;font-size:10.5pt}.qr span{color:#555}
  .keep{margin-top:5mm;font-size:9.5pt;color:#444}
  </style></head><body><div class="pg">
  <div class="hd">${logo ? `<img src="${logo}">` : ''}<div><b>${esc(am ? orgAm : org)}</b><span>${esc(am ? org : orgAm)}</span></div></div>
  <div class="code">${esc(t('Your case number'))} · ${esc(fmtDate(c.createdAt))}</div>
  <div class="num">${esc(fmtCode(c.code))}</div>
  <div class="who">${esc(who)}</div>
  <div class="row">
    ${tgQr ? box(tgQr, t('Follow in Telegram'), t('Scan, then press Start. You get the case number and every change.')) : ''}
    ${box(trQr, t('Check the case online'), t('Scan, then write your case number and the phone number or email on the case.'))}
  </div>
  <div class="keep">${esc(t('Keep this paper. Bring your case number when you come to the office.'))}</div>
  </div></body></html>`)
  w.document.close()
  setTimeout(() => { try { w.focus(); w.print() } catch { /* print from the preview */ } setTimeout(() => frame.remove(), 60000) }, 500)
}
