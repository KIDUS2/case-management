import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { fmtDate, fmtDayFull } from '../ui.js'
import { LETTER_KINDS } from '../letter.js'

const TONE = { VALID: ['ok', 'This letter is genuine and still valid.'], EXPIRED: ['warn', 'This letter is genuine, but its validity has ended.'], REVOKED: ['bad', 'This letter was withdrawn by the diocese. Do not accept it.'] }

/** Public page: type or scan the code on a letter to see what the diocese issued. */
export default function VerifyLetter({ start, onBack }) {
  const [code, setCode] = useState(start || '')
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const go = async e => {
    e?.preventDefault(); setErr(''); setRes(null)
    try { setRes(await api('/public/letters/' + encodeURIComponent(code.trim()))) } catch (x) { setErr(x.message) }
  }
  useEffect(() => { if (start) go() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [tone, text] = res?.found ? TONE[res.state] || ['warn', res.state] : ['bad', 'No letter has this code. It may be forged or mistyped.']
  return (
    <div className="center" style={{ alignItems: 'flex-start', paddingTop: 40 }}>
      <div className="card" style={{ maxWidth: 560, width: '100%' }}>
        <button className="btn ghost sm" onClick={onBack}>← {t('Back')}</button>
        <h1>{t('Check a letter')}</h1>
        <p className="muted">{t('Enter the code printed at the bottom of the letter.')}</p>
        <form onSubmit={go}>
          <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH-JKLM" maxLength={20} autoFocus />
          <button className="btn" disabled={code.trim().length < 8}>{t('Check')}</button>
        </form>
        {err && <div className="err">{err}</div>}
        {res && (
          <div className={'ltr-res ' + tone}>
            <b>{t(text)}</b>
            {res.found && (
              <dl>
                <dt>{t('Letter')}</dt><dd>{t(LETTER_KINDS[res.kind] || res.kind)}</dd>
                <dt>{t('Name')}</dt><dd>{res.personName}</dd>
                <dt>{t('Church when issued')}</dt><dd>{res.churchWhenIssued || '—'}{res.positionWhenIssued ? ' · ' + res.positionWhenIssued : ''}</dd>
                <dt>{t('Issued')}</dt><dd>{fmtDate(res.issuedAt)}</dd>
                {res.validUntil && <><dt>{t('Valid until')}</dt><dd>{fmtDayFull(res.validUntil)}</dd></>}
                {res.nowServing && <><dt>{t('Serves today at')}</dt><dd>{res.nowServing}{res.nowPosition ? ' · ' + res.nowPosition : ''}</dd></>}
              </dl>
            )}
            {res.note && <p><b>{t(res.note)}</b></p>}
          </div>
        )}
      </div>
    </div>
  )
}
