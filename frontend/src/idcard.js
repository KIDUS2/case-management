import QRCode from 'qrcode'
import JsBarcode from 'jsbarcode'
import { blob } from './api.js'
import { fmtId, personName } from './ui.js'
import { isEC, ecText } from './ethcal.js'
import { getLang, t } from './i18n.js'

const RANKS = { LAYPERSON: 'Layperson', DEACON: 'Deacon', PRIEST: 'Priest', MONK: 'Monk', NUN: 'Nun', CHANTER: 'Chanter', TEACHER: 'Teacher', OTHER: 'Other' }
export const SPIRITUAL_RANK = RANKS

const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const day = d => (d ? (isEC() ? ecText(d, false) : new Date(d + 'T00:00:00').toLocaleDateString(getLang() === 'am' ? 'am-ET' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' })) : '—')
const PERSON = '<svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="#8fb1c9"/><path d="M3.5 21c.6-5 4.3-7.6 8.5-7.6s7.9 2.6 8.5 7.6z" fill="#8fb1c9"/></svg>'
const toDataUrl = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b) })

const AGE = d => { if (!d) return '—'; const t = new Date(d + 'T00:00:00'); return Math.max(0, Math.floor((Date.now() - t.getTime()) / 31557600000)) }

/** Fine overlapping rings (a "guilloche" rosette) in light blue: makes the card hard to copy and gives it its look. */
function guilloche() {
  let r = ''
  for (let k = 0; k < 30; k++) r += `<ellipse cx="520" cy="290" rx="190" ry="64" transform="rotate(${k * 6} 520 290)"/>`
  let l = ''
  for (let k = 0; k < 9; k++) l += `<path d="M${40 + k * 4} 0 C ${90 + k * 4} 130 ${-10 + k * 4} 260 ${40 + k * 4} 540"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" preserveAspectRatio="none">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9f0fd"/><stop offset=".55" stop-color="#bfe2f7"/><stop offset="1" stop-color="#d4edfb"/></linearGradient></defs>
  <rect width="856" height="540" fill="url(#g)"/>
  <g fill="none" stroke="#4f9fd6" stroke-width="1.1" opacity=".33">${r}</g>
  <g fill="none" stroke="#6bb6e6" stroke-width="1" opacity=".4">${l}</g>
  <path d="M30 120 C 60 200 10 280 40 400" fill="none" stroke="#5bb0e6" stroke-width="5" stroke-dasharray="1 11" stroke-linecap="round" opacity=".6"/></svg>`
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`
}

/** Code 128 barcode of the 12-digit ID, as inline SVG markup. */
function barcode(value) {
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    JsBarcode(svg, String(value), { format: 'CODE128', displayValue: false, margin: 0, height: 40, width: 2, background: 'transparent', lineColor: '#234861' })
    svg.setAttribute('preserveAspectRatio', 'none'); svg.removeAttribute('width'); svg.removeAttribute('height'); svg.style.cssText = 'width:100%;height:100%;display:block'
    return svg.outerHTML
  } catch { return '' }
}

/** The link inside the QR code: scanning it opens the employee's file in this app (after sign-in). */
export const profileLink = e => `${location.origin}/?emp=${e.employeeId}`

/** Opens a print page with the front and back of the employee ID card. */
export async function printIdCard(e) {
  // printed from a hidden frame inside the app, so no pop-up window can be blocked by the browser
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(frame)
  const w = frame.contentWindow
  let photo = ''
  if (e.hasPhoto) { try { photo = await toDataUrl(await blob(`/employees/${e.id}/photo`)) } catch { /* the card still prints without it */ } }
  const asset = async u => { try { return await toDataUrl(await (await fetch(u)).blob()) } catch { return '' } }
  const cross = await asset('/ewtc-logo.png')
  const qr = await QRCode.toDataURL(profileLink(e), { margin: 0, width: 300, errorCorrectionLevel: 'M' })
  const sex = e.gender === 'MALE' ? 'Male · ወንድ' : e.gender === 'FEMALE' ? 'Female · ሴት' : '—'
  const rank = RANKS[e.spiritualRank] || ''
  const expired = e.idExpired
  let org = 'Addis Ababa Diocese', orgAm = 'የአዲስ አበባ ሀገረ ስብከት'
  try { const b = await (await fetch('/api/public/brand')).json(); org = b.org || org; orgAm = b.orgAm || orgAm } catch { /* the original names are used */ }
  const am = getLang() === 'am'
  const L = (en, a) => (am ? a : en)
  const bars = barcode(e.employeeId)
  const bg = guilloche()
  const footerBits = [e.phone ? L('Tel: ', 'ስልክ: ') + e.phone : '', e.email || ''].filter(Boolean).join('   ·   ') || e.churchName || ''
  w.document.open()
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(e.fullName)} – ID</title><style>
  @page{size:A4;margin:0}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  :root{--navy:#234861;--ink:#1d3a50;--soft:#4f6f86}
  body{margin:0;font-family:Calibri,"Segoe UI","Noto Sans Ethiopic","Nyala",Arial,sans-serif;background:#dfe6ea;color:var(--ink);display:flex;flex-direction:column;align-items:center;gap:14mm;padding:12mm 0}
  .card{flex:none;width:85.6mm;height:54mm;break-inside:avoid;border-radius:3.4mm;position:relative;overflow:hidden;background:${bg} center/100% 100% no-repeat;box-shadow:0 2px 14px #0003;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .head{position:absolute;left:0;right:0;top:0;height:13.2mm;background:var(--navy);color:#fff;display:flex;align-items:center;gap:2mm;padding:0 3mm 0 3.2mm}
  .head .logo{width:10.2mm;height:10.2mm;object-fit:contain;flex:none;margin-top:1.4mm;background:#fff;border-radius:50%;padding:.4mm;box-shadow:0 0 0 .3mm #d4a937}
  .head .t{flex:1;text-align:center;font-weight:800;font-size:2.05mm;line-height:1.2;letter-spacing:.02em;padding-top:3.3mm}
  .slot{position:absolute;left:50%;top:.8mm;width:10mm;height:1.7mm;margin-left:-5.75mm;border-radius:1.1mm;background:#fff;box-shadow:inset 0 .2mm .4mm #0004}
  .idno{position:absolute;right:7mm;top:14.2mm;font-size:2.6mm;font-weight:700;letter-spacing:.02em}
  .idno span{font-weight:500}
  .photo{position:absolute;left:4.2mm;top:15.4mm;width:22.5mm;height:26.5mm;border-radius:1.6mm;background:#e9f4fb;overflow:hidden;display:grid;place-items:center;font-size:8mm;color:#8fb3c9;box-shadow:0 0 0 .35mm #fff}
  .photo img{width:100%;height:100%;object-fit:cover}
  .ttl{position:absolute;left:33mm;top:18.2mm;font-size:3.3mm;font-weight:800;color:#163246;border-bottom:.35mm solid var(--navy);line-height:1.1;padding-bottom:.2mm}
  .g{position:absolute;left:33mm;right:9.5mm;top:23.4mm;display:grid;grid-template-columns:23mm 8mm 1fr;column-gap:1.4mm;row-gap:.9mm}
  .g .c2{grid-column:span 2}
  .l{font-size:2.1mm;font-weight:800;color:var(--navy);letter-spacing:.01em;line-height:1.1}
  .v{font-size:2.35mm;line-height:1.15;color:#1d3a50;word-break:break-word}
  .v.n{font-weight:600}
  .bad{color:#b42318;font-weight:700}
  .sig{position:absolute;left:5mm;top:43.6mm;font-size:2.25mm;font-weight:800;color:var(--navy);display:flex;align-items:flex-end;gap:1.4mm}
  .sig i{display:block;width:17mm;border-bottom:.25mm solid var(--soft);height:2.4mm}
  .bc{position:absolute;left:79.6mm;top:18.6mm;width:22.5mm;height:4.8mm;transform-origin:0 0;transform:translateX(4.8mm) rotate(90deg)}
  .foot{position:absolute;left:0;right:0;bottom:0;height:5mm;background:#ffffffa8;display:flex;align-items:center;justify-content:center;font-size:2.2mm;color:var(--ink);white-space:nowrap;overflow:hidden;padding:0 3mm}
  /* back */
  .back .band{position:absolute;left:0;right:0;top:4.8mm;height:8.8mm;background:#020c12}
  .back .no{position:absolute;left:0;right:0;top:15.6mm;text-align:center;font-size:2.7mm;letter-spacing:.7mm;color:var(--ink)}
  .back .ins{position:absolute;left:23.5mm;width:39.5mm;top:21mm;text-align:center;font-size:2mm;line-height:1.45}
  .back .ins b{display:block;font-size:2.6mm;margin-bottom:.4mm;color:#163246}
  .back .qr{position:absolute;left:5mm;top:31mm;width:16.5mm;height:16.5mm;background:#fff;padding:.9mm;border-radius:.8mm}
  .back .r{position:absolute;left:64.5mm;top:15.8mm;width:20mm;font-size:2.2mm;line-height:1.3}
  .back .r b{display:block;font-size:2.15mm;color:#163246;margin-top:1.8mm}.back .r b:first-child{margin-top:0}
  .back .mini{position:absolute;left:69.5mm;top:31.8mm;width:12.6mm;height:15mm;border-radius:1mm;overflow:hidden;background:#e9f4fb;display:grid;place-items:center;color:#8fb3c9}
  .back .mini img{width:100%;height:100%;object-fit:cover}
  .back .wm{position:absolute;left:50%;top:36mm;width:11mm;margin-left:-5.5mm;opacity:.35}
  .back .org{position:absolute;left:0;right:0;bottom:1.8mm;text-align:center;font-size:2.35mm;letter-spacing:1.05mm;color:var(--ink)}
  .card{zoom:2}
  .hint{font:12px system-ui;color:#456}
  @media print{body{background:#fff;padding:14mm 0 0;gap:10mm}.card{box-shadow:none;outline:.2mm dashed #8a9ba6;outline-offset:1mm}.hint{display:none}}
  </style></head><body>
  <div class="card front">
    <div class="head"><img class="logo" src="${cross}" alt=""><div class="t">${esc(am ? orgAm : org.toUpperCase())}<br>${L('EMPLOYEE ID CARD', 'የሠራተኛ መታወቂያ ካርድ')}</div></div>
    <div class="slot"></div>
    <div class="idno">${L('ID NO :', 'መታወቂያ ቁጥር :')} <span>${esc(fmtId(e.employeeId))}</span></div>
    <div class="photo">${photo ? `<img src="${photo}" alt="">` : PERSON}</div>
    <div class="ttl">${L('EMPLOYEE INFORMATION', 'የሠራተኛ መረጃ')}</div>
    <div class="g">
      <div><div class="l">${L('FULL NAME :', 'ሙሉ ስም :')}</div><div class="v n">${esc(personName(e))}</div></div>
      <div><div class="l">${L('AGE:', 'ዕድሜ:')}</div><div class="v">${esc(AGE(e.birthDate))}</div></div>
      <div><div class="l">${L('SEX:', 'ጾታ:')}</div><div class="v">${e.gender === 'MALE' ? L('M', 'ወ') : e.gender === 'FEMALE' ? L('F', 'ሴ') : '—'}</div></div>
      <div><div class="l">${L('CHURCH:', 'ቤተ ክርስቲያን:')}</div><div class="v">${esc(e.churchName || '—')}</div></div>
      <div class="c2"><div class="l">${L('JOB TITLE :', 'የሥራ መደብ :')}</div><div class="v">${esc(e.position || e.profession || (rank ? t(rank) : '') || '—')}</div></div>
      <div><div class="l">${L('ID ISSUE :', 'የተሰጠበት :')}</div><div class="v">${esc(day(e.idIssuedOn))}</div></div>
      <div class="c2"><div class="l">${L('ID EXP :', 'የሚያበቃበት :')}</div><div class="v ${expired ? 'bad' : ''}">${esc(day(e.idExpiresOn))}</div></div>
    </div>
    <div class="sig">${L('SIGN :', 'ፊርማ :')} <i></i></div>
    <div class="bc">${bars}</div>
    <div class="foot">${esc(footerBits)}</div>
  </div>
  <div class="card back">
    <div class="band"></div>
    <div class="no">ID &nbsp; ${esc(fmtId(e.employeeId))}</div>
    <div class="ins"><b>${L('INSTRUCTION:', 'መመሪያ:')}</b>${am ? esc(orgAm) + ' ንብረት ነው። ለሌላ ሰው አይተላለፍም። በሥራ ላይ ሲሆኑ በግልጽ ይታይ፤ አገልግሎት ሲያበቃ ይመለስ። ቢገኝ እባክዎ ለቅርብ ቤተ ክርስቲያን ጽ/ቤት ያስረክቡ።' : 'Property of the ' + esc(org) + '. Non-transferable. Must be worn visibly when on duty and returned when service ends. If found, please return to the nearest church office.'}</div>
    <img class="qr" src="${qr}" alt="QR">
    <div class="r"><b>${L('PERSONAL TEL:', 'የግል ስልክ:')}</b>${esc(e.phone || '—')}<b>${L('CHRISTIAN NAME:', 'የክርስትና ስም:')}</b>${esc(e.christianName || '—')}</div>
    <div class="mini">${photo ? `<img src="${photo}" alt="">` : PERSON}</div>
    <div class="org">${esc(am ? orgAm : org.toUpperCase())}</div>
  </div>
  <div class="hint">${L('Shown at twice the card size. To print the real card size, set the print scale to 50%, then cut along the dashed lines.', 'ካርዱ በእጥፍ መጠን ታይቷል። ትክክለኛውን መጠን ለማተም የህትመት መጠኑን 50% ያድርጉ፤ ከዚያ በነጥብ መስመሮቹ ይቁረጡ።')}</div>
  </body></html>`)
  w.document.close()
  await new Promise(r => setTimeout(r, 400))
  w.focus(); w.print()
  setTimeout(() => frame.remove(), 60000)
  return true
}
