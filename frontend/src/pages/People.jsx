import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ago, fmtCode, STATUS, titleName } from '../ui.js'

const SIZE = 30

/** Everyone who has been registered on a case, with their details and the cases they are in. */
export default function People({ onOpen }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null)
  const [cases, setCases] = useState({})

  useEffect(() => {
    const h = setTimeout(() => {
      api('/people?' + new URLSearchParams({ q: q.trim(), page, size: SIZE })).then(r => { setD(r); setErr('') }).catch(x => setErr(x.message))
    }, 250)
    return () => clearTimeout(h)
  }, [q, page])

  const toggle = async p => {
    if (open === p.id) return setOpen(null)
    setOpen(p.id)
    if (!cases[p.id]) { try { const r = await api(`/persons/${p.id}/cases`); setCases(c => ({ ...c, [p.id]: r })) } catch (x) { setErr(x.message) } }
  }
  const pages = d ? Math.max(1, Math.ceil(d.total / SIZE)) : 1
  const ROLE = { COMPLAINANT: 'Reported it', SUBJECT: 'It is about them', INVOLVED: 'Called in' }

  return (
    <>
      <div className="head"><div><h1>{t('People on cases')}</h1>
        <p className="muted">{t('Everyone registered on a case: who brought it, who it is about and who was called in. Open a person to see their cases.')}</p></div></div>
      {err && <div className="err">{err}</div>}
      <div className="card">
        <input style={{ width: '100%' }} placeholder={t('Search by name, church, phone or employee number')} value={q} onChange={e => { setQ(e.target.value); setPage(0) }} />
        {!d ? <p className="muted">{t('Loading…')}</p> : d.items.length === 0 ? <p className="muted" style={{ marginTop: 12 }}>{t('Nobody matches.')}</p> : (
          <div className="list" style={{ marginTop: 10 }}>
            {d.items.map(p => (
              <div key={p.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
                <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="avatar">{(p.fullName || '?')[0]}</div>
                  <div className="grow" style={{ minWidth: 180 }}><b>{p.title ? (titleName(p.title) || p.title) + ' ' : ''}{p.fullName}</b>
                    <small style={{ display: 'block' }}>{p.church}{p.subCity ? ' · ' + p.subCity : ''}{p.phone ? ' · ' + p.phone : ''}{p.employeeId ? ' · ' + p.employeeId : ''}</small></div>
                  <button type="button" className="btn ghost sm" onClick={() => toggle(p)} aria-expanded={open === p.id}>{t('{n} case(s)', { n: p.cases })} {open === p.id ? '▴' : '▾'}</button>
                </div>
                {open === p.id && (
                  <div style={{ margin: '8px 0 0 52px' }}>
                    {!cases[p.id] ? <small className="muted">{t('Loading…')}</small> : cases[p.id].map(c => (
                      <div key={c.id} className="row" style={{ gap: 10, padding: '4px 0', alignItems: 'baseline', flexWrap: 'wrap' }}>
                        <button type="button" className="btn ghost sm" onClick={() => onOpen(c.id)}>{fmtCode(c.code)}</button>
                        <span className="badge">{t(ROLE[c.role] || c.role)}</span>
                        <small className="muted grow">{c.issues || c.topic || ''}</small>
                        <small className="muted">{ago(c.at)}</small>
                      </div>))}
                  </div>)}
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
