import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'

const Megaphone = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M15 9a4 4 0 0 1 0 6" /><path d="M18 6.5a8 8 0 0 1 0 11" /></svg>
)
const Briefcase = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /><path d="M3 13h18" /></svg>
)

const day = s => new Date(s + 'T00:00:00')
const daysLeft = s => Math.round((day(s) - new Date(new Date().toDateString())) / 86400000)
const fmt = s => day(s).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
const isNew = n => n.createdAt && Date.now() - new Date(n.createdAt).getTime() < 3 * 86400000

function Closing({ n }) {
  if (!n.closesOn) return null
  const d = daysLeft(n.closesOn)
  const word = n.kind === 'VACANCY' ? 'Apply by ' : 'Until '
  return <span className={'pn-when' + (d <= 3 ? ' soon' : '')}>{word}{fmt(n.closesOn)}{d >= 0 && d <= 7 ? ` · ${d === 0 ? 'last day' : d === 1 ? '1 day left' : d + ' days left'}` : ''}</span>
}

/** Notices and open positions that Public Relations posted, shown on the public home page: one large notice at a time
 *  (turning by itself, stopped when the visitor points at it), with every notice listed below. Nothing is shown when there are none. */
export default function PublicNotices() {
  const [list, setList] = useState([])
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  const timer = useRef(null)
  useEffect(() => { api('/public/notices').then(setList).catch(() => {}) }, [])
  const many = list.length > 1
  useEffect(() => {
    clearInterval(timer.current)
    const calm = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!many || hold || calm) return
    timer.current = setInterval(() => setI(x => (x + 1) % list.length), 7000)
    return () => clearInterval(timer.current)
  }, [many, hold, list.length])
  if (!list.length) return null
  const cur = list[Math.min(i, list.length - 1)]
  const go = k => setI((k + list.length) % list.length)
  const vac = cur.kind === 'VACANCY'

  return (
    <section className="loffers pn" id="notices" aria-label="Notices">
      <h2>Notices and open positions</h2>
      <p className="pn-count">{list.length === 1 ? '1 notice' : `${list.length} notices`}</p>
      <div className="pn-stage" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
        <article className={'pn-feature' + (vac ? ' vac' : '')} key={cur.id} aria-live="polite">
          <div className="pn-top">
            <span className="pn-icon">{vac ? <Briefcase /> : <Megaphone />}</span>
            <span className="pn-kind">{vac ? 'Open position' : 'Notice'}</span>
            {isNew(cur) && <span className="pn-new">New</span>}
          </div>
          <h3>{cur.title}</h3>
          <p className="pn-body">{cur.body}</p>
          <Closing n={cur} />
        </article>
        {many && <>
          <button type="button" className="pn-arrow l" aria-label="Previous notice" onClick={() => go(i - 1)}>‹</button>
          <button type="button" className="pn-arrow r" aria-label="Next notice" onClick={() => go(i + 1)}>›</button>
          <div className="pn-dots" role="tablist">{list.map((n, k) => <button type="button" key={n.id} role="tab" aria-selected={k === i} aria-label={`Notice ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => go(k)} />)}</div>
        </>}
      </div>
      {many && (
        <ul className="pn-list">
          {list.map((n, k) => (
            <li key={n.id}>
              <button type="button" className={k === i ? 'on' : ''} onClick={() => setI(k)}>
                <span className="pn-mini">{n.kind === 'VACANCY' ? <Briefcase /> : <Megaphone />}</span>
                <span className="pn-t"><b>{n.title}</b>{n.closesOn && <small>{n.kind === 'VACANCY' ? 'Apply by ' : 'Until '}{fmt(n.closesOn)}</small>}</span>
                {isNew(n) && <span className="pn-new">New</span>}
              </button>
            </li>))}
        </ul>)}
    </section>
  )
}
