import { useEffect, useState } from 'react'
import DateInput from './DateInput.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { fmtDate, fmtDayFull } from '../ui.js'
import { LETTER_KINDS, letterTemplate, printLetter } from '../letter.js'

const STATE = { ACTIVE: ['s-ok', 'Valid'], REVOKED: ['s-court', 'Withdrawn'] }

/** Authenticated letters for one employee. Each has a code; anyone holding it can check later that it is genuine. */
export default function LettersCard({ e, setErr }) {
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState('EMPLOYMENT')
  const [to, setTo] = useState('')
  const [body, setBody] = useState('')
  const [until, setUntil] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => api('/letters/person/' + e.id).then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [e.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { setKind('EMPLOYMENT'); setBody(letterTemplate('EMPLOYMENT', e)); setTo(''); setUntil(''); setOpen(true) }
  const pickKind = k => { setKind(k); setBody(letterTemplate(k, e)) }
  const issue = async ev => {
    ev.preventDefault(); setErr(''); setBusy(true)
    try { const l = await api('/letters', { method: 'POST', body: { personId: e.id, kind, addressee: to, body, validUntil: until || null } }); setOpen(false); await load(); printLetter(l) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const revoke = async l => {
    const reason = window.prompt(t('Why is this letter withdrawn?'))
    if (!reason) return
    try { await api(`/letters/${l.id}/revoke`, { method: 'POST', body: { reason } }); load() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="card">
      <div className="xf-top"><h2 style={{ margin: 0 }}>{t('Authenticated letters')}</h2>{!open && <button className="btn sm" style={{ margin: 0 }} onClick={start}>{t('Issue a letter')}</button>}</div>
      <p className="muted">{t('Each letter carries a code. Later, anyone can enter the code on the public page to check it is real and still valid.')}</p>
      {open && (
        <form onSubmit={issue}>
          <div className="chips">{Object.entries(LETTER_KINDS).map(([k, l]) => <button key={k} type="button" className={'chip' + (kind === k ? ' on' : '')} onClick={() => pickKind(k)}>{t(l)}</button>)}</div>
          <label>{t('Addressed to (optional)')}</label>
          <input value={to} maxLength={200} onChange={x => setTo(x.target.value)} placeholder={t('For example: the bank, an employer, a court')} />
          <label>{t('Letter text')}</label>
          <textarea rows={8} maxLength={4000} value={body} onChange={x => setBody(x.target.value)} />
          <label>{t('Valid until (optional)')}</label>
          <DateInput value={until} onChange={x => setUntil(x.target.value)} />
          <div className="iact"><button className="btn sm" disabled={busy}>{t('Issue and print')}</button><button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>{t('Cancel')}</button></div>
        </form>
      )}
      {list && list.length === 0 && !open && <p className="muted">{t('No letters issued yet.')}</p>}
      {(list || []).map(l => {
        const [cls, label] = STATE[l.status] || ['s-open', l.status]
        return (
          <div className="ltr-row" key={l.id}>
            <div><b>{t(LETTER_KINDS[l.kind])}</b> <span className={'badge ' + cls}>{t(label)}</span>
              <small className="muted">{l.code} · {fmtDate(l.issuedAt)} · {l.issuedBy}{l.validUntil ? ' · ' + t('until') + ' ' + fmtDayFull(l.validUntil) : ''} · {t('checked {n} times', { n: l.checks })}</small>
              {l.requestId && <small className="muted">{l.handedOverAt ? t('Given to {w} on {d}', { w: l.handedOverTo, d: fmtDate(l.handedOverAt) }) : t('Not given to the person yet')}</small>}
              {l.revokeReason && <small className="muted">{l.revokeReason}</small>}</div>
            <div className="iact">
              <button className="btn ghost sm" onClick={() => printLetter(l)}>{t('Print')}</button>
              {l.status === 'ACTIVE' && <button className="btn x" onClick={() => revoke(l)}>{t('Withdraw')}</button>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
