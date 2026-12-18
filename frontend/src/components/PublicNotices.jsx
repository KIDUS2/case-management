import { useEffect, useState } from 'react'
import { api } from '../api.js'

/** Notices and open positions that Public Relations posted, shown on the public home page. Nothing is shown when there are none. */
export default function PublicNotices() {
  const [list, setList] = useState([])
  useEffect(() => { api('/public/notices').then(setList).catch(() => {}) }, [])
  if (!list.length) return null
  return (
    <section className="loffers" id="notices" aria-label="Notices">
      <h2>Notices and open positions</h2>
      <div className="lgrid">
        {list.map(n => (
          <article className="lcard" key={n.id}>
            <span className="licon">{n.kind === 'VACANCY' ? '' : ''}</span>
            <h3>{n.kind === 'VACANCY' ? 'Open position: ' : ''}{n.title}</h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{n.body}</p>
            {n.closesOn && <p><small>{n.kind === 'VACANCY' ? 'Apply by ' : 'Until '}{new Date(n.closesOn + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</small></p>}
          </article>
        ))}
      </div>
    </section>
  )
}
