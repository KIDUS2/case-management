import { useEffect, useMemo, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { fmtDate, todayStr, OPTION_LISTS } from '../ui.js'
import { askConfirm } from '../dialog.js'

const SCORE = { 5: 'Excellent', 4: 'Very good', 3: 'Good', 2: 'Needs improvement', 1: 'Poor' }
const FLAG = { NEVER: ['s-court', 'Never evaluated'], OVERDUE: ['s-court', 'Evaluation is old'], LOW: ['s-court', 'Low score'], FOLLOWUP: ['s-new', 'Follow-up is due'] }

/** One employee: the evaluations so far, and a form to add the next one. */
function Panel({ row, me, months, onChanged, onClose }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const blank = { period: '', evaluatedOn: todayStr(), score: 3, strengths: '', concerns: '', plan: '', followUpOn: '' }
  const [f, setF] = useState(blank)
  const load = () => api('/monitoring/employee/' + row.personId).then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [row.personId]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await api('/monitoring/employee/' + row.personId, { method: 'POST', body: { ...f, score: Number(f.score), followUpOn: f.followUpOn || null } }); setAdding(false); setF(blank); await load(); onChanged() }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const done = async id => { try { await api(`/monitoring/evaluations/${id}/followed-up`, { method: 'POST' }); await load(); onChanged() } catch (x) { setErr(x.message) } }
  const del = async id => {
    if (!(await askConfirm(t('Delete this evaluation? This cannot be undone.'), { title: t('Delete'), confirmText: t('Delete') }))) return
    try { await api('/monitoring/evaluations/' + id, { method: 'DELETE' }); await load(); onChanged() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="card">
      <div className="xf-top"><div><h2>{row.name}</h2><p className="muted">{row.church}{row.position ? ' · ' + row.position : ''}</p></div><button className="btn ghost sm" onClick={onClose}>{t('Close')}</button></div>
      {err && <div className="err">{err}</div>}
      {!adding && <div className="iact"><button className="btn sm" onClick={() => setAdding(true)}>{t('Add an evaluation')}</button></div>}
      {adding && (
        <form onSubmit={save}>
          <div className="xf-grid">
            <div><label>{t('Period it covers')}</label><input required maxLength={60} value={f.period} onChange={e => setF({ ...f, period: e.target.value })} placeholder={t('For example: 2026 first half')} /></div>
            <div><label>{t('Date of evaluation')}</label><DateInput max={todayStr()} value={f.evaluatedOn} onChange={e => setF({ ...f, evaluatedOn: e.target.value })} required /></div>
            <div><label>{t('Score')}</label>
              <select value={f.score} onChange={e => setF({ ...f, score: e.target.value })}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} · {t(SCORE[n])}</option>)}</select></div>
          </div>
          <label>{t('What went well')}</label><textarea rows={2} maxLength={3000} value={f.strengths} onChange={e => setF({ ...f, strengths: e.target.value })} />
          <label>{t('Concerns')}{Number(f.score) <= 2 ? ' *' : ''}</label><textarea rows={2} maxLength={3000} value={f.concerns} onChange={e => setF({ ...f, concerns: e.target.value })} required={Number(f.score) <= 2} />
          <label>{t('Plan for the next period')}</label><textarea rows={2} maxLength={3000} value={f.plan} onChange={e => setF({ ...f, plan: e.target.value })} />
          <label>{t('Follow up on (optional)')}</label><DateInput min={f.evaluatedOn} value={f.followUpOn} onChange={e => setF({ ...f, followUpOn: e.target.value })} style={{ maxWidth: 200 }} />
          <div className="iact"><button className="btn sm" disabled={busy}>{t('Save')}</button><button type="button" className="btn ghost sm" onClick={() => setAdding(false)}>{t('Cancel')}</button></div>
        </form>
      )}
      {list && list.length === 0 && <p className="muted">{t('No evaluation yet. One is expected at least every {m} months.', { m: months })}</p>}
      {(list || []).map(x => (
        <div className="ltr-row" key={x.id} style={{ display: 'block' }}>
          <b>{x.period}</b> · <span className={'badge ' + (x.score <= 2 ? 's-court' : x.score >= 4 ? 's-ok' : 's-ref')}>{x.score} · {t(SCORE[x.score])}</span>
          <small className="muted" style={{ display: 'block' }}>{fmtDate(x.evaluatedOn)} · {x.evaluator}</small>
          {x.strengths && <p style={{ margin: '4px 0' }}><b>{t('What went well')}:</b> {x.strengths}</p>}
          {x.concerns && <p style={{ margin: '4px 0' }}><b>{t('Concerns')}:</b> {x.concerns}</p>}
          {x.plan && <p style={{ margin: '4px 0' }}><b>{t('Plan for the next period')}:</b> {x.plan}</p>}
          <div className="iact">
            {x.followUpOn && <span className={'badge ' + (x.followUpDone ? 's-ok' : 's-new')}>{x.followUpDone ? t('Follow-up done') : t('Follow up on {d}', { d: fmtDate(x.followUpOn) })}</span>}
            {x.followUpOn && !x.followUpDone && <button className="btn ghost sm" onClick={() => done(x.id)}>{t('Mark follow-up as done')}</button>}
            {me.role === 'ADMIN' && <button className="btn x" onClick={() => del(x.id)}>{t('Delete')}</button>}
          </div>
        </div>))}
    </div>
  )
}

/** Monitoring: who is doing well, who needs the office's attention, and each employee's evaluations. */
export default function Monitoring({ me }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [flag, setFlag] = useState('')
  const [sub, setSub] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [v, setV] = useState(0)
  useEffect(() => { api('/monitoring/overview').then(d => { setData(d); setErr('') }).catch(e => setErr(e.message)) }, [v])
  const rows = useMemo(() => (data?.rows || []).filter(r => {
    if (flag === 'FINE' ? r.flags.length > 0 : flag && !r.flags.includes(flag)) return false
    if (sub && r.subCity !== sub) return false
    const s = q.trim().toLowerCase()
    return !s || (r.name + ' ' + r.church + ' ' + (r.position || '')).toLowerCase().includes(s)
  }), [data, flag, sub, q])
  const c = data?.counts
  const tile = (n, label, k) => <button type="button" className={flag === k ? 'warn' : ''} onClick={() => setFlag(flag === k ? '' : k)}><b>{n}</b><span>{t(label)}</span></button>
  return (
    <>
      <p className="muted">{t('Everyone who serves should be evaluated at least every {m} months. This list shows who has not been, who scored low, and whose follow-up is due.', { m: data?.months ?? 12 })}</p>
      {err && <div className="err">{err}</div>}
      {c && <div className="hr-sum">
        {tile(c.employees, 'Employees', '')}{tile(c.never, 'Never evaluated', 'NEVER')}{tile(c.overdue, 'Evaluation is old', 'OVERDUE')}{tile(c.low, 'Low score', 'LOW')}{tile(c.followUp, 'Follow-up is due', 'FOLLOWUP')}{tile(c.fine, 'Nothing to do', 'FINE')}
      </div>}
      <div className="xf-grid" style={{ margin: '12px 0' }}>
        <div><label>{t('Show')}</label><select value={flag} onChange={e => setFlag(e.target.value)}>
          <option value="">{t('All')}</option>{Object.entries(FLAG).map(([k, [, l]]) => <option key={k} value={k}>{t(l)}</option>)}<option value="FINE">{t('Nothing to do')}</option></select></div>
        <div><label>{t('Sub-city')}</label><select value={sub} onChange={e => setSub(e.target.value)}><option value="">{t('All')}</option>{(OPTION_LISTS.subCities || []).map(x => <option key={x.code} value={x.code}>{x.label}</option>)}</select></div>
        <div><label>{t('Search')}</label><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Name, church or position')} /></div>
      </div>
      {open && <Panel row={open} me={me} months={data?.months ?? 12} onChanged={() => setV(x => x + 1)} onClose={() => setOpen(null)} />}
      <div className="card">
        <table className="rank"><thead><tr><th>{t('Employee')}</th><th>{t('Church')}</th><th>{t('Last evaluation')}</th><th>{t('Needs attention')}</th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.personId} onClick={() => setOpen(r)} style={{ cursor: 'pointer' }}>
              <td><b>{r.name}</b>{r.position ? <small className="muted"> · {r.position}</small> : null}</td>
              <td>{r.church}</td>
              <td>{r.lastOn ? <>{fmtDate(r.lastOn)} · {r.lastScore}/5</> : <span className="muted">—</span>}</td>
              <td>{r.flags.length === 0 ? <span className="muted">—</span> : r.flags.map(k => <span key={k} className={'badge ' + FLAG[k][0]} style={{ marginRight: 4 }}>{t(FLAG[k][1])}</span>)}</td>
            </tr>))}</tbody></table>
        {data && rows.length === 0 && <p className="muted">{t('Nobody matches.')}</p>}
      </div>
    </>
  )
}
