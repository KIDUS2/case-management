import { useEffect, useMemo, useState } from 'react'
import DateInput from '../components/DateInput.jsx'
import Select from '../components/Select.jsx'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { ROLES, OPTION_LISTS, fmtDate, todayStr } from '../ui.js'
import { printLetter, LETTER_KINDS } from '../letter.js'

const STATE = { PENDING: ['s-ref', 'Waiting for a decision'], APPROVED: ['s-ok', 'Approved and moved'], REJECTED: ['s-court', 'Refused'], CANCELLED: ['s-open', 'Withdrawn'] }
const EXIT = { RESIGNED: 'Resigned', RETIRED: 'Retired', DISMISSED: 'Dismissed', DECEASED: 'Passed away', REMOVED: 'Removed from the management', OTHER: 'Other reason' }
const FILTERS = [['PENDING', 'Waiting'], ['APPROVED', 'Approved'], ['REJECTED', 'Refused'], ['', 'All']]

/** How many employees each church has. */
function PerChurch() {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [sub, setSub] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => { api('/transfers/headcount').then(setRows).catch(e => setErr(e.message)) }, [])
  const shown = useMemo(() => (rows || []).filter(r => (!sub || (r.subCity || '') === sub) && (r.church + ' ' + (r.subCity || '')).toLowerCase().includes(q.trim().toLowerCase())), [rows, q, sub])
  const subs = useMemo(() => {
    const m = new Map()
    ;(rows || []).forEach(r => { const k = r.subCity || ''; const o = m.get(k) || { name: k, churches: 0, people: 0 }; o.churches++; o.people += r.employees; m.set(k, o) })
    return [...m.values()].sort((a, b) => b.people - a.people)
  }, [rows])
  const total = (rows || []).reduce((n, r) => n + r.employees, 0)
  const shownTotal = shown.reduce((n, r) => n + r.employees, 0)
  const max = Math.max(1, ...(rows || []).map(r => r.employees))
  return (
    <div className="card">
      <div className="xf-top"><div><h2>{t('Employees in each church')}</h2><p className="muted">{t('{n} employees in {c} churches', { n: total, c: (rows || []).length })}</p></div>
        <input className="search" placeholder={t('Search a church or sub-city…')} value={q} onChange={e => setQ(e.target.value)} /></div>
      {err && <div className="err">{err}</div>}
      {rows === null && !err && <p className="muted">…</p>}
      <div className="xf-total"><b>{total}</b><span>{t('employees in all of Addis Ababa')}</span></div>
      <div className="xf-subs">
        <button className={'xf-sub' + (sub === '' ? ' on' : '')} onClick={() => setSub('')}><b>{total}</b><span>{t('All sub-cities')}</span></button>
        {subs.map(x => <button key={x.name || '-'} className={'xf-sub' + (sub === x.name ? ' on' : '')} onClick={() => setSub(sub === x.name ? '' : x.name)}><b>{x.people}</b><span>{x.name || t('No sub-city')}</span><small>{t('{c} churches', { c: x.churches })}</small></button>)}
      </div>
      {(sub || q) && <p className="muted">{t('{n} employees in the churches shown', { n: shownTotal })}</p>}
      <div className="xf-count">
        {shown.map(r => (
          <div className="xf-crow" key={r.churchId}>
            <span className="xf-cname"><b>{r.church}</b>{r.subCity ? <small>{r.subCity}</small> : null}</span>
            <span className="xf-bar"><i style={{ width: Math.max(r.employees ? 4 : 0, (r.employees / max) * 100) + '%' }} /></span>
            <b className="xf-num">{r.employees}</b>
          </div>
        ))}
        {rows && shown.length === 0 && <p className="muted">{t('No church matches.')}</p>}
      </div>
    </div>
  )
}

/** Pick one or many employees and ask for them to move to another church. */
function NewTransfer({ churches, onSent }) {
  const [from, setFrom] = useState('')
  const [q, setQ] = useState('')
  const [list, setList] = useState([])
  const [picked, setPicked] = useState({})
  const [to, setTo] = useState('')
  const [position, setPosition] = useState('')
  const [date, setDate] = useState(todayStr())
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState('MOVE')
  const [exitKind, setExitKind] = useState('')
  const [repl, setRepl] = useState('')
  const [mates, setMates] = useState([])

  useEffect(() => {
    const h = setTimeout(() => {
      const p = new URLSearchParams({ size: 100 }); if (q.trim()) p.set('q', q.trim()); if (from) p.set('churchId', from)
      api('/employees?' + p).then(r => setList(r.items)).catch(e => setErr(e.message))
    }, 250)
    return () => clearTimeout(h)
  }, [q, from])

  const ids = Object.keys(picked).filter(k => picked[k]).map(Number)
  const only = ids.length === 1 ? list.find(e => e.id === ids[0]) : null
  useEffect(() => {
    setRepl('')
    if (mode !== 'EXIT' || !only) { setMates([]); return }
    api(`/employees?churchId=${only.churchId}&size=100`).then(r => setMates(r.items.filter(x => x.id !== only.id))).catch(() => setMates([]))
  }, [mode, only?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = id => setPicked(p => ({ ...p, [id]: !p[id] }))
  const selectable = list.filter(e => String(e.churchId) !== String(to))
  const allOn = selectable.length > 0 && selectable.every(e => picked[e.id])
  const toggleAll = () => setPicked(p => { const n = { ...p }; selectable.forEach(e => { n[e.id] = !allOn }); return n })
  const toName = mode === 'EXIT' ? '' : churches.find(c => String(c.id) === String(to))?.name

  const send = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const exit = mode === 'EXIT'
      await api('/transfers', { method: 'POST', body: mode === 'PROMOTION'
        ? { personIds: ids, kind: 'PROMOTION', newPosition: position.trim(), effectiveDate: date || null, reason }
        : exit
        ? { personIds: ids, kind: 'EXIT', exitKind, replacementId: repl ? Number(repl) : null, effectiveDate: date || null, reason }
        : { personIds: ids, toChurchId: to ? Number(to) : null, newPosition: position.trim() || null, effectiveDate: date || null, reason } })
      setPicked({}); setReason(''); setPosition(''); setExitKind(''); setRepl(''); onSent()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  return (
    <form className="card" onSubmit={send}>
      <h2>{t('New request')}</h2>
      <div className="chips" style={{ marginBottom: 10 }}>
        <button type="button" className={'chip' + (mode === 'MOVE' ? ' on' : '')} onClick={() => setMode('MOVE')}>{t('Move to another church')}</button>
        <button type="button" className={'chip' + (mode === 'PROMOTION' ? ' on' : '')} onClick={() => setMode('PROMOTION')}>{t('Promotion')}</button>
        <button type="button" className={'chip' + (mode === 'EXIT' ? ' on' : '')} onClick={() => setMode('EXIT')}>{t('Leaves the service')}</button>
      </div>
      <p className="muted">{mode === 'PROMOTION' ? t('Choose who is promoted and the new position. It happens only after an approver says yes, and the system then makes the authenticated letter.') : mode === 'EXIT' ? t('Choose who leaves and why. You can name who takes over the place. It happens only after an approver says yes.') : t('Choose one person or many, and the church they move to. The move happens only after an approver says yes.')}</p>
      {err && <div className="err">{err}</div>}
      <div className="xf-grid">
        <div><label>{mode === 'MOVE' ? t('Moving from') : t('Church they serve now')}</label><Select block value={from} onChange={setFrom} label={mode === 'MOVE' ? t('Moving from') : t('Church they serve now')} options={[{ value: '', label: t('Any church') }, ...churches.map(c => ({ value: String(c.id), label: c.name }))]} /></div>
        {mode === 'EXIT' && <div><label>{t('Why they leave')}</label><Select block value={exitKind} onChange={setExitKind} label={t('Why they leave')} required options={[{ value: '', label: t('Choose') }, ...Object.entries(EXIT).map(([k, l]) => ({ value: k, label: t(l) }))]} /></div>}
        {mode === 'EXIT' && <div><label>{t('Who takes over the place (optional)')}</label><Select block value={repl} onChange={setRepl} label={t('Who takes over the place')} options={[{ value: '', label: only ? t('Nobody yet') : t('Select one person first') }, ...mates.map(m => ({ value: String(m.id), label: m.fullName + (m.position ? ' · ' + m.position : '') }))]} /></div>}
        {mode === 'MOVE' && <div><label>{t('Moving to')}</label><Select block value={to} onChange={setTo} label={t('Moving to')} options={[{ value: '', label: t('Not chosen yet — the office will find a place') }, ...churches.map(c => ({ value: String(c.id), label: c.name }))]} /></div>}
        {mode === 'PROMOTION' && <div><label>{t('New position')}</label><Select block value={position} onChange={setPosition} label={t('New position')} required options={[{ value: '', label: t('— choose —') }, ...(OPTION_LISTS.positions || []).filter(x => x.active).map(x => ({ value: x.label, label: x.label }))]} /></div>}
        {mode === 'MOVE' && <div><label>{t('New position (if it changes)')}</label><Select block value={position} onChange={setPosition} label={t('New position')} options={[{ value: '', label: t('Same position') }, ...(OPTION_LISTS.positions || []).filter(x => x.active).map(x => ({ value: x.label, label: x.label }))]} /></div>}
        {mode === 'MOVE' && !to && <p className="muted span">{t('The office will see open places for the same position that pay at least the same salary, and choose one.')}</p>}
        <div><label>{t('Starts on')}</label><DateInput value={date} onChange={e => setDate(e.target.value)} /></div>
      </div>
      <label>{t('Reason')}</label>
      <textarea rows={2} maxLength={500} required value={reason} onChange={e => setReason(e.target.value)} placeholder={mode === 'EXIT' ? t('Explain what happened') : mode === 'PROMOTION' ? t('Why is this person promoted?') : t('Why is this person moving?')} />
      <div className="xf-pick">
        <div className="xf-picktop">
          <input className="search" placeholder={t('Search by name or ID…')} value={q} onChange={e => setQ(e.target.value)} />
          <button type="button" className="btn ghost sm" onClick={toggleAll} disabled={!selectable.length}>{allOn ? t('Clear all') : t('Select all shown')}</button>
        </div>
        <div className="xf-people">
          {list.length === 0 && <p className="muted">{t('Nobody found.')}</p>}
          {list.map(e => {
            const same = String(e.churchId) === String(to)
            return (
              <label key={e.id} className={'xf-person' + (picked[e.id] && !same ? ' on' : '') + (same ? ' off' : '')}>
                <input type="checkbox" disabled={same} checked={!!picked[e.id] && !same} onChange={() => toggle(e.id)} />
                <span><b>{e.fullName}</b><small>{e.churchName}{e.position ? ' · ' + e.position : ''}</small></span>
              </label>
            )
          })}
        </div>
      </div>
      <div className="xf-send">
        <span className="muted">{ids.length ? t('{n} selected', { n: ids.length }) + (toName ? ' → ' + toName : '') : t('Nobody selected yet.')}</span>
        <button className="btn" disabled={busy || !ids.length || (mode === 'MOVE' ? false : mode === 'PROMOTION' ? !position.trim() : !exitKind) || reason.trim().length < 3}>{t('Ask for approval')}</button>
      </div>
    </form>
  )
}

/** Print the letter a decision made, and record that it was given to the person. */
function LetterBits({ r, me, refresh }) {
  const [err, setErr] = useState('')
  const print = async () => {
    try { const l = (await api('/letters/person/' + r.personId)).find(x => x.id === r.letterId); if (l) printLetter(l) } catch (x) { setErr(x.message) }
  }
  const given = async () => {
    const who = window.prompt(t('Who received the letter?'), r.personName)
    if (!who) return
    try { await api(`/letters/${r.letterId}/given`, { method: 'POST', body: { receivedBy: who } }); refresh() } catch (x) { setErr(x.message) }
  }
  return (
    <span className="iact" title={err}>
      <button className="btn ghost sm" onClick={print}>{t('Print letter')}</button>
      {r.letterGivenAt ? <span className="badge s-ok">{t('Given')}</span> : (['ADMIN', 'HR'].includes(me.role) || me.hrAccess) ? <button className="btn sm" onClick={given}>{t('Mark as given')}</button> : <span className="badge s-ref">{t('Not given yet')}</span>}
    </span>
  )
}

/** Letters made by decisions that were not yet given to the person: the office must clear this list. */
function Waiting({ me, version, refresh }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api('/letters/waiting').then(setList).catch(e => setErr(e.message)) }, [version])
  const given = async l => {
    const who = window.prompt(t('Who received the letter?'), l.personName)
    if (!who) return
    try { await api(`/letters/${l.id}/given`, { method: 'POST', body: { receivedBy: who } }); refresh() } catch (x) { setErr(x.message) }
  }
  return (
    <div className="card">
      <h2>{t('Letters to give')}</h2>
      <p className="muted">{t('Every approved transfer, promotion or leaving makes a letter. The person must receive it. Mark it as given when they have it.')}</p>
      {err && <div className="err">{err}</div>}
      {list && list.length === 0 && <p className="muted">{t('Every letter has been given.')}</p>}
      {(list || []).map(l => (
        <div className="ltr-row" key={l.id}>
          <div><b>{l.personName}</b> · {t(LETTER_KINDS[l.kind] || l.kind)}<small className="muted">{l.code} · {fmtDate(l.issuedAt)} · {l.churchName || ''}</small></div>
          <div className="iact">
            <button className="btn ghost sm" onClick={() => printLetter(l)}>{t('Print letter')}</button>
            {(['ADMIN', 'HR'].includes(me.role) || me.hrAccess) && <button className="btn sm" onClick={() => given(l)}>{t('Mark as given')}</button>}
          </div>
        </div>))}
    </div>
  )
}

/** The requests: one card per batch, so a bulk move is decided in one click. */
function Requests({ me, rules, refresh, version }) {
  const [filter, setFilter] = useState('PENDING')
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [note, setNote] = useState({})
  useEffect(() => { api('/transfers?size=100&status=' + filter).then(d => { setData(d); setErr('') }).catch(e => setErr(e.message)) }, [filter, version])

  const batches = useMemo(() => {
    const m = new Map()
    ;(data?.items || []).forEach(r => { if (!m.has(r.batchId)) m.set(r.batchId, []); m.get(r.batchId).push(r) })
    return [...m.values()]
  }, [data])

  const decide = async (rows, approve) => {
    setErr('')
    const key = rows[0].batchId
    try {
      await api('/transfers/decide', { method: 'POST', body: { batchId: key, approve, note: note[key] || '' } })
      refresh()
    } catch (x) { setErr(x.message) }
  }
  const withdraw = async r => { try { await api('/transfers/' + r.id, { method: 'DELETE' }); refresh() } catch (x) { setErr(x.message) } }
  const mine = r => r.requestedBy === me.username
  const [finding, setFinding] = useState(null) // { id, list }
  const find = async r => {
    setErr('')
    if (finding?.id === r.id) { setFinding(null); return }
    try { setFinding({ id: r.id, list: await api(`/transfers/${r.id}/matches`) }) } catch (x) { setErr(x.message) }
  }
  const choose = async (r, churchId) => {
    try { await api(`/transfers/${r.id}/place`, { method: 'PUT', body: { churchId } }); setFinding(null); refresh() } catch (x) { setErr(x.message) }
  }
  const SAL = { OK: 'Salary is the same or higher', UNKNOWN: 'Salary not set yet', LOWER: 'Salary is lower' }

  return (
    <>
      <div className="xf-filter"><div className="tabs">{FILTERS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{t(l)}</button>)}</div></div>
      {err && <div className="err">{err}</div>}
      {data && batches.length === 0 && <div className="card"><p className="muted">{t('No transfer requests here.')}</p></div>}
      {batches.map(rows => {
        const first = rows[0]
        const waiting = rows.filter(r => r.status === 'PENDING')
        const canDecide = rules?.canApprove && waiting.length > 0 && (rules.selfApprove || !mine(first))
        const [cls, label] = STATE[first.status] || ['s-open', first.status]
        return (
          <div className="card xf-batch" key={first.batchId}>
            <div className="xf-bh">
              <div><b>{rows.length > 1 ? t('{n} employees', { n: rows.length }) : first.personName}</b> → <b>{first.kind === 'EXIT' ? t('leaves the service') + ' · ' + t(EXIT[first.exitKind] || first.exitKind) : first.kind === 'PROMOTION' ? t('promoted to {p}', { p: first.newPosition }) : first.toChurch}</b>
                <small className="muted">{t('Asked by {u} on {d}', { u: first.requestedBy, d: fmtDate(first.requestedAt) })}</small></div>
              <span className={'badge ' + cls}>{t(label)}</span>
            </div>
            <p className="xf-reason">{first.reason}</p>
            <table className="rank"><tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td><b>{r.personName}</b>{r.employeeId ? <small className="muted"> {r.employeeId}</small> : null}</td>
                  <td>{r.kind === 'PROMOTION' ? <>{r.fromChurch} · {r.newPosition}</> : r.kind === 'EXIT' ? <>{r.fromChurch}{r.replacementName ? ' · ' + t('replaced by {n}', { n: r.replacementName }) : ''}</> : <>{r.fromChurch} → {r.toChurch || <i className="muted">{t('place not chosen yet')}</i>}{r.newPosition ? ' · ' + r.newPosition : ''}</>}</td>
                  <td>{r.status !== first.status || rows.length > 1 ? <span className={'badge ' + (STATE[r.status]?.[0] || '')}>{t(STATE[r.status]?.[1] || r.status)}</span> : null}</td>
                  <td className="r">{r.status === 'APPROVED' && r.letterId ? <LetterBits r={r} me={me} refresh={refresh} /> : null}{r.status === 'PENDING' && r.kind !== 'EXIT' && r.kind !== 'PROMOTION' && rules?.canApprove ? <button className="btn x" onClick={() => find(r)}>{r.toChurch ? t('Change place') : t('Find places')}</button> : null}{r.status === 'PENDING' && (mine(r) || me.role === 'ADMIN') ? <button className="btn x" onClick={() => withdraw(r)}>{t('Withdraw')}</button> : null}</td>
                </tr>))}
            </tbody></table>
            {finding && rows.some(r => r.id === finding.id) && (
              <div className="xf-find">
                <b>{t('Open places for the same position')}</b>
                {finding.list.length === 0 ? <p className="muted">{t('No church has an open place for this position right now.')}</p> : (
                  <ul>{finding.list.map(m => (
                    <li key={m.churchId}>
                      <span><b>{m.church}</b> <small className="muted">{m.subCity} · {t('{n} open', { n: m.vacant })} · {t(SAL[m.salary] || m.salary)}</small></span>
                      <button className="btn sm" disabled={m.salary === 'LOWER'} onClick={() => choose(rows.find(r => r.id === finding.id), m.churchId)}>{t('Choose this place')}</button>
                    </li>))}</ul>)}
              </div>)}
            {first.decidedBy && first.status !== 'PENDING' && <p className="muted">{t('Decided by {u} on {d}', { u: first.decidedBy, d: fmtDate(first.decidedAt) })}{first.decisionNote ? ' · ' + first.decisionNote : ''}</p>}
            {waiting.length > 0 && rules?.canApprove && !canDecide && <p className="muted">{t('You asked for this yourself, so another approver has to decide it.')}</p>}
            {canDecide && (
              <div className="xf-decide">
                <input placeholder={t('Note (needed when you refuse)')} value={note[first.batchId] || ''} onChange={e => setNote({ ...note, [first.batchId]: e.target.value })} />
                <button className="btn ok sm" onClick={() => decide(waiting, true)}>{first.kind === 'EXIT' || first.kind === 'PROMOTION' ? t('Approve') : t('Approve and move')}</button>
                <button className="btn danger sm" onClick={() => decide(waiting, false)}>{t('Refuse')}</button>
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}

/** Administrator only: who may decide, and whether someone may decide their own request. */
function Rules({ rules, onSaved }) {
  const [roles, setRoles] = useState(rules.approverRoles)
  const [self, setSelf] = useState(rules.selfApprove)
  const [msg, setMsg] = useState('')
  const flip = r => setRoles(x => (x.includes(r) ? x.filter(y => y !== r) : [...x, r]))
  const save = async () => {
    try { await api('/transfers/rules', { method: 'PUT', body: { approverRoles: roles, selfApprove: self } }); setMsg(t('Saved.')); onSaved() } catch (x) { setMsg(x.message) }
  }
  return (
    <div className="card">
      <h2>{t('Who approves transfers')}</h2>
      <p className="muted">{t('The administrator can always decide. Add other roles if you want them to approve too.')}</p>
      <div className="chips">{rules.choices.map(r => <button key={r} type="button" disabled={r === 'ADMIN'} className={'chip' + (roles.includes(r) || r === 'ADMIN' ? ' on' : '')} onClick={() => flip(r)}>{t(ROLES[r])}</button>)}</div>
      <label className="xf-self"><input type="checkbox" checked={self} onChange={e => setSelf(e.target.checked)} /> {t('Allow an approver to decide a transfer they asked for themselves')}</label>
      <div className="xf-send"><span className="muted">{msg}</span><button className="btn sm" onClick={save}>{t('Save')}</button></div>
    </div>
  )
}

export default function Transfers({ me }) {
  const [view, setView] = useState('requests')
  const [churches, setChurches] = useState([])
  const [rules, setRules] = useState(null)
  const [version, setVersion] = useState(0)
  const [waiting, setWaiting] = useState(0)
  const canAsk = (['ADMIN', 'HR'].includes(me.role) || me.hrAccess)
  const bump = () => setVersion(v => v + 1)
  useEffect(() => { api('/churches').then(setChurches).catch(() => {}) }, [])
  useEffect(() => { api('/transfers/pending-count').then(c => setWaiting(c.lettersWaiting || 0)).catch(() => {}) }, [version])
  useEffect(() => { api('/transfers/rules').then(setRules).catch(() => {}) }, [version])
  const views = [['requests', 'Requests'], ...(canAsk ? [['new', 'New request']] : []), ['letters', 'Letters to give'], ['counts', 'Employees per church'], ...(me.role === 'ADMIN' ? [['rules', 'Approval rules']] : [])]
  return (
    <div className="xf">
      <div className="xf-views"><div className="tabs">{views.map(([k, l]) => <button key={k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{t(l)}{k === 'letters' && waiting > 0 ? ` (${waiting})` : ''}</button>)}</div></div>
      {view === 'letters' && <Waiting me={me} version={version} refresh={bump} />}
      {view === 'requests' && <Requests me={me} rules={rules} refresh={bump} version={version} />}
      {view === 'new' && canAsk && <NewTransfer churches={churches} onSent={() => { bump(); setView('requests') }} />}
      {view === 'counts' && <PerChurch />}
      {view === 'rules' && me.role === 'ADMIN' && rules && <Rules rules={rules} onSaved={bump} />}
    </div>
  )
}
