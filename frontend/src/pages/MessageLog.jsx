import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ago, dashCode } from '../ui.js'

const SIZE = 30

/** Every text message and email sent to a person: to whom, about which case, and whether it went. */
export default function MessageLog({ onOpen }) {
  const [status, setStatus] = useState('')
  const [channel, setChannel] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    const h = setTimeout(() => {
      const qs = new URLSearchParams({ page, size: SIZE })
      if (status) qs.set('status', status)
      if (channel) qs.set('channel', channel)
      if (q.trim()) qs.set('q', q.trim())
      api('/message-log?' + qs).then(r => { setD(r); setErr('') }).catch(x => setErr(x.message))
    }, 250)
    return () => clearTimeout(h)
  }, [status, channel, q, page])

  const badge = s => <span className={'badge ' + (s === 'SENT' ? 's-ok' : s === 'FAILED' ? 's-court' : 's-ref')}>{t(s === 'SENT' ? 'Sent' : s === 'FAILED' ? 'Failed' : 'Not really sent')}</span>
  const sum = d ? d.summary : {}
  const pages = d ? Math.max(1, Math.ceil(d.total / SIZE)) : 1
  const change = fn => v => { fn(v); setPage(0) }

  return (
    <>
      <div className="head"><div><h1>{t('Messages sent')}</h1>
        <p className="muted">{t('Every text message and email the system sent to a person, with the case it was about and whether it went through.')}</p></div></div>
      {err && <div className="err">{err}</div>}
      {d && (sum.LOGGED || 0) > 0 && <div className="ccd-note warn"><div>{t('{n} message(s) in the last 7 days were only written to the server log and not delivered. Switch on the text message or email provider in the server settings.', { n: sum.LOGGED })}</div></div>}
      {d && <div className="row" style={{ gap: 10, flexWrap: 'wrap', margin: '4px 0 12px' }}>
        <span className="badge s-ok">{t('Sent')}: {sum.SENT || 0}</span>
        <span className="badge s-court">{t('Failed')}: {sum.FAILED || 0}</span>
        <span className="badge s-ref">{t('Not really sent')}: {sum.LOGGED || 0}</span>
        <small className="muted">{t('last 7 days')}</small>
      </div>}
      <div className="card">
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <input style={{ flex: 1, minWidth: 200 }} placeholder={t('Search by case number or phone / email')} value={q} onChange={e => change(setQ)(e.target.value)} />
          <select value={status} onChange={e => change(setStatus)(e.target.value)} aria-label={t('Status')}>
            <option value="">{t('Any status')}</option><option value="SENT">{t('Sent')}</option><option value="FAILED">{t('Failed')}</option><option value="LOGGED">{t('Not really sent')}</option>
          </select>
          <select value={channel} onChange={e => change(setChannel)(e.target.value)} aria-label={t('Channel')}>
            <option value="">{t('Text and email')}</option><option value="SMS">{t('Text message')}</option><option value="EMAIL">{t('Email')}</option>
          </select>
        </div>
        {!d ? <p className="muted">{t('Loading…')}</p> : d.items.length === 0 ? <p className="muted" style={{ marginTop: 12 }}>{t('No messages match.')}</p> : (
          <div className="list" style={{ marginTop: 10 }}>
            {d.items.map(m => (
              <div className="row" key={m.id} style={{ justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--line)', alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div>{badge(m.status)} <b>{m.channel === 'EMAIL' ? t('Email') : t('Text message')}</b> → {m.to}
                    {m.code && <> · <button type="button" className="btn ghost sm" onClick={() => onOpen(m.caseId)}>{t('Case')} {dashCode(m.code)}</button></>}
                    {!m.code && m.by && <small className="muted"> · {t('sent by')} @{m.by}</small>}</div>
                  <small className="muted" style={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.text}</small>
                  {m.error && <small className="warn" style={{ display: 'block' }}>{t('Reason')}: {m.error}</small>}
                </div>
                <small className="muted" style={{ whiteSpace: 'nowrap' }}>{ago(m.at)}</small>
              </div>))}
          </div>)}
        {d && d.total > SIZE && <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <button type="button" className="btn ghost sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>{t('Previous')}</button>
          <small className="muted">{t('Page {a} of {b}', { a: page + 1, b: pages })}</small>
          <button type="button" className="btn ghost sm" disabled={page + 1 >= pages} onClick={() => setPage(p => p + 1)}>{t('Next')}</button>
        </div>}
      </div>
    </>
  )
}
