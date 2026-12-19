import { useEffect, useMemo, useState } from 'react'
import Select from '../components/Select.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import AnnounceVacancy from '../components/AnnounceVacancy.jsx'

/** Rows of "position + seats" the office can edit: the template for all churches, or one church's own changes. */
function SeatEditor({ title, hint, rows, setRows, known, onSave, onCancel, busy, canSalary }) {
  const set = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="card vc-edit">
      <h2>{title}</h2>
      <p className="muted">{hint}</p>
      <datalist id="vc-known">{known.map(k => <option key={k} value={k} />)}</datalist>
      {rows.map((r, i) => (
        <div className={'vc-erow' + (canSalary ? ' sal' : '')} key={i}>
          <input list="vc-known" value={r.position} maxLength={120} placeholder={t('Position, for example Priest')} onChange={e => set(i, 'position', e.target.value)} />
          <input type="number" min="0" max="99" value={r.seats} onChange={e => set(i, 'seats', e.target.value)} aria-label={t('Seats')} />
          {canSalary && <input type="number" min="0" step="0.01" required={!!r.position.trim()} value={r.salary ?? ''} onChange={e => set(i, 'salary', e.target.value)} placeholder={t('Salary (birr)')} aria-label={t('Salary (birr)')} />}
          <button type="button" className="btn x" onClick={() => setRows(rows.filter((_, j) => j !== i))}>{t('Remove')}</button>
        </div>
      ))}
      <div className="iact">
        <button type="button" className="btn ghost sm" onClick={() => setRows([...rows, { position: '', seats: 1, salary: '' }])}>+ {t('Add a position')}</button>
        <button type="button" className="btn sm" disabled={busy} onClick={onSave}>{t('Save')}</button>
        <button type="button" className="btn ghost sm" onClick={onCancel}>{t('Cancel')}</button>
      </div>
    </div>
  )
}

/** Open places in the churches: by church, sub-city and the whole diocese. */
export default function Vacancies({ me }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [sub, setSub] = useState('')
  const [pos, setPos] = useState('')
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null) // { kind: 'template' } or { kind: 'church', id, name }
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const canSet = ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role)
  const canAnnounce = canSet || !!me.canNotice   // may put notices on the public home page
  const [ann, setAnn] = useState(null)   // the church whose open places are being announced
  const [done, setDone] = useState('')
  const load = () => api('/vacancies').then(x => { setD(x); setErr('') }).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])

  const subs = useMemo(() => {
    const m = new Map()
    ;(d?.churches || []).forEach(c => { const k = c.subCity || ''; const o = m.get(k) || { name: k, open: 0, req: 0, churches: 0 }; o.open += c.vacant; o.req += c.required; o.churches += c.vacant > 0 ? 1 : 0; m.set(k, o) })
    return [...m.values()].sort((a, b) => b.open - a.open)
  }, [d])
  const positions = useMemo(() => [...new Set((d?.churches || []).flatMap(c => c.seats.filter(s => s.vacant > 0).map(s => s.position)))].sort(), [d])
  const shown = useMemo(() => (d?.churches || []).filter(c => (!sub || (c.subCity || '') === sub) && c.church.toLowerCase().includes(q.trim().toLowerCase())
    && (!pos || c.seats.some(s => s.position === pos && s.vacant > 0)) && (!onlyOpen || c.vacant > 0)), [d, sub, pos, q, onlyOpen])
  const all = d?.churches || []
  const open = all.reduce((n, c) => n + c.vacant, 0), req = all.reduce((n, c) => n + c.required, 0)

  const startTemplate = () => { setRows((d.template || []).map(s => ({ position: s.position, seats: s.required, salary: s.salary ?? '' }))); setEdit({ kind: 'template' }) }
  const startChurch = async c => {
    try {
      const own = await api('/vacancies/church/' + c.churchId)
      setRows(own.map(x => ({ position: x.position, seats: x.seats, salary: x.salary ?? '' }))); setEdit({ kind: 'church', id: c.churchId, name: c.church })
    } catch (x) { setErr(x.message) }
  }
  const save = async () => {
    setBusy(true); setErr('')
    try {
      const body = rows.filter(r => r.position.trim()).map(r => ({ position: r.position.trim(), seats: Number(r.seats), salary: r.salary === '' || r.salary == null ? null : Number(r.salary) }))
      await api(edit.kind === 'template' ? '/vacancies/template' : '/vacancies/church/' + edit.id, { method: 'PUT', body })
      setEdit(null); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  if (!d) return err ? <div className="err">{err}</div> : <p className="muted">…</p>
  return (
    <>
      {err && <div className="err">{err}</div>}
      {done && <div className="ok">{done}</div>}
      {ann && <AnnounceVacancy church={ann} onDone={m => { setAnn(null); setDone(m) }} onCancel={() => setAnn(null)} />}
      {edit && <SeatEditor
        title={edit.kind === 'template' ? t('Positions every church needs') : t('Changes for {c}', { c: edit.name })}
        hint={edit.kind === 'template' ? t('How many people each position needs in a church. This applies to every church unless a church has its own change.') : t('Only what is different here. Use 0 when this church does not need that position.')}
        rows={rows} setRows={setRows} known={d.knownPositions} onSave={save} onCancel={() => setEdit(null)} busy={busy} canSalary={canSet} />}
      <div className="card">
        <div className="xf-top">
          <div><h2>{t('Open places')}</h2><p className="muted">{d.template.length === 0 && all.every(c => c.required === 0) ? t('No positions are set up yet. Set what each church needs first.') : t('Places that are still empty, by church, sub-city and the whole diocese.')}</p></div>
          {canSet && !edit && <button className="btn ghost sm" onClick={startTemplate}>{t('Set what churches need')}</button>}
        </div>
        <div className="xf-total"><b>{open}</b><span>{t('open places in the whole diocese, out of {n}', { n: req })}</span></div>
        <div className="xf-subs">
          <button className={'xf-sub' + (sub === '' ? ' on' : '')} onClick={() => setSub('')}><b>{open}</b><span>{t('All sub-cities')}</span></button>
          {subs.map(x => <button key={x.name || '-'} className={'xf-sub' + (sub === x.name ? ' on' : '')} onClick={() => setSub(sub === x.name ? '' : x.name)}><b>{x.open}</b><span>{x.name || t('No sub-city')}</span><small>{t('{c} churches with open places', { c: x.churches })}</small></button>)}
        </div>
        <div className="vc-bar">
          <input className="search" placeholder={t('Search a church…')} value={q} onChange={e => setQ(e.target.value)} />
          <div className="emp-church-wrap"><Select block value={pos} onChange={setPos} label={t('Position')} options={[{ value: '', label: t('Any position') }, ...positions.map(p => ({ value: p, label: p }))]} /></div>
          <label className="xf-self" style={{ margin: 0 }}><input type="checkbox" checked={onlyOpen} onChange={e => setOnlyOpen(e.target.checked)} /> {t('Only churches with open places')}</label>
        </div>
        <div className="vc-list">
          {shown.length === 0 && <p className="muted">{t('Nothing to show.')}</p>}
          {shown.map(c => (
            <div className="vc-church" key={c.churchId}>
              <div className="vc-name"><b>{c.church}</b><small>{c.subCity || ''}</small></div>
              <div className="vc-seats">
                {c.seats.filter(s => pos ? s.position === pos : true).map(s => (
                  <span key={s.position} className={'vc-seat' + (s.vacant > 0 ? ' open' : '')}>{s.position}<b>{s.filled}/{s.required}</b>{s.vacant > 0 && <i>{t('{n} open', { n: s.vacant })}</i>}</span>
                ))}
                {c.seats.length === 0 && <span className="muted">{t('No positions set for this church')}</span>}
              </div>
              <div className="vc-act"><span className={'badge ' + (c.vacant > 0 ? 's-ref' : 's-ok')}>{c.vacant > 0 ? t('{n} open', { n: c.vacant }) : t('Full')}</span>
                {canAnnounce && c.vacant > 0 && !ann && <button className="btn x" style={{ color: 'inherit' }} onClick={() => { setDone(''); setAnn(c) }}>{t('Announce')}</button>}
                {canSet && !edit && <button className="btn x" style={{ color: 'inherit' }} onClick={() => startChurch(c)}>{t('Change')}</button>}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
