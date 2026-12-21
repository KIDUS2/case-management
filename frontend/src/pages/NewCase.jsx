import { useEffect, useState } from 'react'
import { isFull, FLOW, STATUS } from '../ui.js'
import Icon from '../components/Icon.jsx'
import Select from '../components/Select.jsx'
import { api, upload } from '../api.js'
import { t } from '../i18n.js'
import GroupSheet, { blankRow } from '../components/GroupSheet.jsx'
import { askConfirm, celebrate } from '../dialog.js'
import { newRef, queueCase, flush } from '../offline.js'
import AppointmentPicker from '../components/AppointmentPicker.jsx'
import { previewFile } from '../preview.js'
import { OPTION_LISTS, topicName, applyOptions, personName, titleOptions, splitName, initial, fmtCode, CATEGORY, catOptions, workingOptions, addDays, todayStr, fmtSize, fmtId } from '../ui.js'

const blankIssue = () => ({ category: 'HR', description: '', departmentId: '', returnOn: addDays(todayStr(), 7) })
const blankParty = (status = 'ACTIVE_EMPLOYEE') => ({ employeeId: '', fullName: '', title: '', firstName: '', middleName: '', lastName: '', churchName: '', phone: '', email: '', extraPhones: [], phoneExempt: false, workingStatus: status, sebekaGubayeNo: '', messageLang: 'AM' })

/** The earlier cases of a person who is already on record. Each opens in a new tab so the form being filled in is not lost. */
function PersonCases({ id }) {
  const [list, setList] = useState(null)
  useEffect(() => { setList(null); if (id) api('/persons/' + id + '/cases').then(setList).catch(() => setList([])) }, [id])
  if (!list || list.length === 0) return null
  const ROLE = { COMPLAINANT: 'brought the case', SUBJECT: 'reported on', INVOLVED: 'called in' }
  return (
    <div style={{ marginTop: 8 }}>
      <small className="muted">{t('Earlier cases of this person. Tap one to open it in a new tab.')}</small>
      <div className="pickbox">{list.map(c => (
        <a key={c.id} className="pickrow" href={'#/cases/' + c.id} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
          <b>{fmtCode(c.code)}</b>
          <span>{[t(STATUS[c.status] ? STATUS[c.status].label : c.status), t(ROLE[c.role] || c.role), c.issues || c.topic, new Date(c.at).toLocaleDateString()].filter(Boolean).join(' · ')}</span>
        </a>))}</div>
    </div>
  )
}

function Chips({ options, value, onChange }) {
  return <div className="chips">{Object.entries(options).map(([k, v]) =>
    <button type="button" key={k} className={'chip' + (value === k ? ' on' : '')} onClick={() => onChange(k)}>{v}</button>)}</div>
}

/** What a found person fills into the name fields. */
const split3 = full => { const [a = '', b = '', ...rest] = (full || '').trim().split(/\s+/); return { firstName: a, middleName: b, lastName: rest.join(' ') } }
const nameOf = m => ({ title: m.title || '', fullName: m.fullName, sebekaGubayeNo: m.sebekaGubayeNo || '', ...split3(m.fullName) })

/** Work status and title: a dropdown, like the other filters. `none` adds an empty first choice. */
function ChipPicker({ all, value, onChange, none, label }) {
  const opts = [...(none ? [{ value: '', label: t('No title') }] : []), ...all.map(([k, v]) => ({ value: k, label: t(v) }))]
  return <Select block value={value || ''} onChange={onChange} label={label} options={opts} />
}

/** A validation problem that knows which field to point at (a CSS selector). */
class Problem extends Error { constructor(msg, sel) { super(msg); this.sel = sel } }
const clearFlags = () => {
  document.querySelectorAll('.fielderr').forEach(n => n.remove())
  document.querySelectorAll('.invalid').forEach(n => n.classList.remove('invalid'))
}
/** Mark the field, show the message right under it, scroll to it and put the cursor there. */
function flagField(sel, msg) {
  const el = sel && document.querySelector(sel)
  if (!el) return false
  el.classList.add('invalid')
  const m = document.createElement('small'); m.className = 'fielderr'; m.setAttribute('role', 'alert'); m.textContent = msg.charAt(0).toUpperCase() + msg.slice(1)
  const host = el.parentElement && getComputedStyle(el.parentElement).display === 'flex' ? el.parentElement : el
  host.insertAdjacentElement('afterend', m)
  const clear = () => { el.classList.remove('invalid'); m.remove() }
  el.addEventListener('input', clear, { once: true }); el.addEventListener('change', clear, { once: true })
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true })
  return true
}

const StatusPicker = props => <ChipPicker all={workingOptions()} {...props} />


/** Admin only: add a new title (ማዕርግ) such as Memher or Abba without leaving the form. */
function AddTitle({ onAdded }) {
  const [open, setOpen] = useState(false)
  const [en, setEn] = useState('')
  const [am, setAm] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!en.trim() && !am.trim()) { setErr(t('Please type the title.')); return }
    setBusy(true); setErr('')
    try {
      const made = await api('/options/TITLE', { method: 'POST', body: { label: en.trim() || am.trim(), labelAm: am.trim(), icon: '' } })
      applyOptions(await api('/options'))
      setOpen(false); setEn(''); setAm(''); onAdded && made?.code && onAdded(made.code)
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (!open) return <button type="button" className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => setOpen(true)}>{t('Add a title')}</button>
  return (
    <div className="banner" style={{ marginTop: 6 }}>
      <div className="two">
        <div><label>{t('Title in Amharic')}</label><input value={am} onChange={e => setAm(e.target.value)} maxLength={40} placeholder="መምህር" /></div>
        <div><label>{t('Title in English')}</label><input value={en} onChange={e => setEn(e.target.value)} maxLength={40} placeholder="Memher" /></div>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="iact"><button type="button" className="btn sm" disabled={busy} onClick={save}>{t('Save title')}</button> <button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>{t('Cancel')}</button></div>
    </div>
  )
}

function PartyEditor({ pk, title, party, onChange, onRemove, churches, autoFocus, isAdmin, sub, needId }) {
  const [matches, setMatches] = useState([])
  const setName = patch => { const n = { ...party, ...patch }; set({ ...patch, fullName: [n.firstName, n.middleName, n.lastName].map(x => x.trim()).filter(Boolean).join(' ') }) }
  const set = patch => onChange({ ...party, ...patch })

  useEffect(() => {
    if (sub || party.fullName.trim().length < 3) { setMatches([]); return }
    const t = setTimeout(() => api('/persons/lookup?name=' + encodeURIComponent(party.fullName.trim())).then(setMatches).catch(() => {}), 400)
    return () => clearTimeout(t)
  }, [party.fullName])

  const [found, setFound] = useState(null)
  const [idMsg, setIdMsg] = useState('')
  const findById = async () => {
    const id = party.employeeId.trim(); setFound(null); setIdMsg('')
    if (!id) return
    try {
      const m = await api('/persons/by-employee-id?id=' + encodeURIComponent(id))
      setFound(m); set({ ...nameOf(m), churchName: m.churchName, phone: m.phone || party.phone, extraPhones: m.extraPhones?.length ? m.extraPhones : party.extraPhones, phoneExempt: !!m.phoneExempt, workingStatus: m.workingStatus })
    } catch (x) { setIdMsg(x.message && x.message.startsWith('No employee') ? t('No one with this number yet. Fill in the details below; a new employee ID is created when the case is saved.') : (x.message || t('Something went wrong. Please try again.'))) }
  }

  const [sebMsg, setSebMsg] = useState(null)
  const findBySebeka = async () => {
    const s = (party.sebekaGubayeNo || '').trim(); setSebMsg(null)
    if (s.length < 3) return
    try {
      const r = await api('/persons/lookup?name=' + encodeURIComponent(s))
      const m = r.find(x => (x.sebekaGubayeNo || '').toLowerCase() === s.toLowerCase())
      if (m) { setFound(m); setSebMsg(m); set({ ...nameOf(m), sebekaGubayeNo: s, churchName: m.churchName, phone: m.phone || party.phone, extraPhones: m.extraPhones?.length ? m.extraPhones : party.extraPhones, phoneExempt: !!m.phoneExempt, workingStatus: m.workingStatus }) }
    } catch { /* the person can still be added as new */ }
  }

  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    if (sub || q.trim().length < 3) { setHits([]); return }
    const h = setTimeout(() => api('/persons/lookup?name=' + encodeURIComponent(q.trim())).then(setHits).catch(() => {}), 350)
    return () => clearTimeout(h)
  }, [q])
  const pick = m => {
    setFound(m); setIdMsg(''); setQ(''); setHits([])
    set({ employeeId: m.employeeId || party.employeeId, ...nameOf(m), churchName: m.churchName, phone: m.phone || party.phone, extraPhones: m.extraPhones?.length ? m.extraPhones : party.extraPhones, phoneExempt: !!m.phoneExempt, workingStatus: m.workingStatus })
  }

  const chosen = churches.find(c => c.name.toLowerCase() === party.churchName.trim().toLowerCase())
  const exact = matches.filter(m => m.fullName.toLowerCase() === party.fullName.trim().toLowerCase())
  const use = m => set({ ...nameOf(m), churchName: m.churchName, phone: m.phone || party.phone, extraPhones: m.extraPhones?.length ? m.extraPhones : party.extraPhones, phoneExempt: !!m.phoneExempt, workingStatus: m.workingStatus })

  return (
    <div className="issue" data-pk={pk}>
      <div className="top"><b>{title}</b>{onRemove && <button type="button" className="btn x" onClick={onRemove}>Remove</button>}</div>
      {!sub && <><label>{t('Find an existing person')}</label>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Name, phone, ID or Sebeka number')} maxLength={80} /></>}
      {hits.length > 0 && <div className="pickbox">{hits.map(m =>
        <button type="button" key={m.id} className="pickrow" onClick={() => pick(m)}>
          <b>{personName(m)}</b><span>{[m.employeeId && fmtId(m.employeeId), m.churchName, m.phone].filter(Boolean).join(' · ')}</span>
        </button>)}</div>}
      {q.trim().length >= 3 && hits.length === 0 && <small className="muted">{t('No one found. Fill in the details below to add a new person.')}</small>}
      {party.workingStatus === 'CHURCH_MEMBER' ? <>
        <label>{t('Sebeka Gubaye number')}{needId && <span className="req"> *</span>}</label>
        <input data-f="id" value={party.sebekaGubayeNo || ''} onChange={e => { setSebMsg(null); set({ sebekaGubayeNo: e.target.value }) }} onBlur={findBySebeka} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); findBySebeka() } }} maxLength={40} required={!!needId} placeholder={t('Number on the Sebeka Gubaye card')} />
        {sebMsg ? <div className="banner"><b>{t('Already registered with this number:')}</b> {personName(sebMsg)} · {sebMsg.churchName}. {t('The details are filled in. No new person is created.')}</div>
          : <small className="muted">{t('Required for church members. If the number is already registered, the details are filled in for you.')}</small>}</>
      : sub ? <>
        <label>{t('Employee ID')}</label>
        <input data-f="id" value={party.employeeId} onChange={e => set({ employeeId: e.target.value })} maxLength={40} placeholder="0000 0000 0000" autoCapitalize="characters" /></>
      : <><label>{t('Employee ID (12 digits) or the church’s own number')}</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input data-f="id" value={party.employeeId} onChange={e => { setFound(null); setIdMsg(''); set({ employeeId: e.target.value }) }} onBlur={() => !found && findById()}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); findById() } }} maxLength={40} placeholder="0000 0000 0000" autoCapitalize="characters" />
        <button type="button" className="btn ghost sm" style={{ margin: 0 }} onClick={findById} disabled={!party.employeeId.trim()}>Find</button>
      </div></>}
      {found && <div className="banner"><b>{found.workingStatus === 'CHURCH_MEMBER' ? t('Church member found') + (found.sebekaGubayeNo ? ' · ' + found.sebekaGubayeNo : '') : t('Employee found') + ' ' + fmtId(found.employeeId)}</b> {t('{a} · {b} · in {c} cases ({d} still active)', { a: personName(found), b: found.churchName, c: found.totalCases, d: found.openCases })}
        {found.complaintsAgainst > 0 && <div className="warn">{t('{n} earlier cases are about this person', { n: found.complaintsAgainst })}</div>}
        <PersonCases id={found.id} /></div>}
      {idMsg && <small className="muted">{idMsg}</small>}
      {(titleOptions().length > 0 || isAdmin) && <>
        <label>{t('Title')} <span className="opt">({t('optional')})</span></label>
        {titleOptions().length > 0 && <ChipPicker all={titleOptions()} none label={t('Title')} value={party.title} onChange={v => set({ title: v })} />}
        {isAdmin && <AddTitle onAdded={code => set({ title: code })} />}
      </>}
      <div className="grid3">
        <div><label>{t('First name')} (ስም) <span className="req">*</span></label><input data-f="name" value={party.firstName} onChange={e => setName({ firstName: e.target.value })} maxLength={80} autoFocus={autoFocus} autoComplete="off" placeholder="ስም" /></div>
        <div><label>{t('Father’s name')} (የአባት ስም) <span className="req">*</span></label><input data-f="middle" value={party.middleName || ''} onChange={e => setName({ middleName: e.target.value })} maxLength={80} autoComplete="off" placeholder="የአባት ስም" /></div>
        <div><label>{t('Grandfather’s name')} (የአያት ስም) <span className="req">*</span></label><input data-f="last" value={party.lastName} onChange={e => setName({ lastName: e.target.value })} maxLength={80} autoComplete="off" placeholder="የአያት ስም" /></div>
      </div>
      {party.fullName.trim() && <div className="namecard" aria-live="polite"><span className="avatar sm">{initial(party.fullName)}</span><div><small>{t('Will appear as')}</small><b>{personName(party)}</b></div></div>}
      {exact.map(m => (
        <div className="banner" key={m.id}>
          <b>{t('Already on record:')}</b> {t('{a} · {b} · in {c} cases ({d} still active)', { a: personName(m), b: m.churchName, c: m.totalCases, d: m.openCases })}
          {m.complaintsAgainst > 0 && <div className="warn">{t('{n} earlier cases are about this person', { n: m.complaintsAgainst })}</div>}
          <PersonCases id={m.id} />
          <div><button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => use(m)}>Use these details</button></div>
        </div>
      ))}
      <div className="grid">
        <div><label>{t('Church')} <span className="req">*</span></label><input data-f="church" list="church-list" value={party.churchName} onChange={e => set({ churchName: e.target.value })} placeholder="Start typing…" />
          {chosen && <small className={'subnote' + (chosen.subCity ? '' : ' warn')}>{chosen.subCity ? t('Sub-city: {x}', { x: chosen.subCity }) : t('Sub-city not set for this church yet. Ask the administrator to set it in Churches.')}</small>}</div>
        <div><label>{t('Phone number')}{!party.phoneExempt && <span className="req"> *</span>}</label>
          <input data-f="phone" value={party.phone} onChange={e => set({ phone: e.target.value })} inputMode="tel" maxLength={40} required={!party.phoneExempt} placeholder="09…" /></div>
      </div>
      <div className="grid"><div><label>{t('Email (optional)')}</label>
        <input type="email" data-f="email" value={party.email || ''} onChange={e => set({ email: e.target.value })} maxLength={120} placeholder="name@example.com" autoComplete="off" />
        <small className="hint">{t('The case number can be sent to this email address.')}</small></div>
        <div><label>{t('Send messages in')}</label>
          <select value={party.messageLang || 'AM'} onChange={e => set({ messageLang: e.target.value })}>
            <option value="AM">አማርኛ (Amharic)</option><option value="EN">English</option>
          </select>
          <small className="hint">{t('The whole message and email will be in this language.')}</small></div></div>
      {(party.extraPhones || []).map((ph, k) => (
        <div className="phrow" key={k}>
          <input value={ph} onChange={e => set({ extraPhones: party.extraPhones.map((x, j) => (j === k ? e.target.value : x)) })} inputMode="tel" maxLength={40} placeholder={t('Another phone number (optional)')} aria-label={t('Another phone number (optional)')} />
          <button type="button" className="btn ghost sm" onClick={() => set({ extraPhones: party.extraPhones.filter((_, j) => j !== k) })} aria-label={t('Remove')}><Icon name="close" /></button>
        </div>
      ))}
      <div className="phtools">
        {(party.extraPhones || []).length < 5 && <button type="button" className="btn ghost sm" onClick={() => set({ extraPhones: [...(party.extraPhones || []), ''] })}>{t('Add another phone number')}</button>}
        {isAdmin && <label className="chk"><input type="checkbox" checked={!!party.phoneExempt} onChange={e => set({ phoneExempt: e.target.checked })} /> {t('This person has no phone (admin allows it)')}</label>}
      </div>
      <label>{t('Work status')}</label>
      <StatusPicker label={t('Work status')} value={party.workingStatus} onChange={v => set({ workingStatus: v })} />
    </div>
  )
}

/** A half-written case is kept for this tab (not the files), so switching the language or refreshing never loses it. */
const DRAFT = 'newcase-draft'
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || 'null') || {} } catch { return {} } }
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT) } catch { /* private mode */ } }

export default function NewCase({ me, onCreated, onQueued, goChurches }) {
  const [D] = useState(readDraft)
  const [ref] = useState(newRef)   // identifies this case, so sending it twice never makes two
  const [complainants, setComplainants] = useState(D.complainants || [blankParty()])
  const [size, setSize] = useState(D.size || '1')              // 1, 2, 3 or 'many' (more than 3)
  const [expected, setExpected] = useState(D.expected || 4)         // how many people are expected when the group is big
  const [rows, setRows] = useState(D.rows || [blankRow(), blankRow(), blankRow()]) // the people after the first, for a big group
  const many = size === 'many'
  const [subjects, setSubjects] = useState(D.subjects || [])
  const [issues, setIssues] = useState(D.issues || [blankIssue()])
  const [notes, setNotes] = useState(D.notes || '')
  const [letter, setLetter] = useState(!!D.letter)
  const [topic, setTopic] = useState(D.topic || '')
  const [charity] = useState(false)   // charity requests have their own page; a case is always an issue
  const [solved, setSolved] = useState(!!D.solved)     // sub-city only: already solved at the sub-city
  const [solution, setSolution] = useState(D.solution || '')
  const [churches, setChurches] = useState([])
  const [departments, setDepartments] = useState([])
  const [files, setFiles] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const h = setTimeout(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ complainants, size, expected, rows, subjects, issues, notes, letter, topic, solved, solution })) } catch { /* private mode */ } }, 300)
    return () => clearTimeout(h)
  }, [complainants, size, expected, rows, subjects, issues, notes, letter, topic, solved, solution])
  const topics = (OPTION_LISTS.caseTopics || []).filter(x => x.active)
  const boss = me.role === 'SERA_ASKIYAJIE' || me.role === 'PAPAS'   // the general manager chooses the department herself
  const sub = me.role === 'SUBCITY'   // a sub-city office submits for review instead of registering

  useEffect(() => {
    api('/churches').then(setChurches).catch(e => setErr(e.message))
    if (!sub) api('/departments').then(d => setDepartments(d.filter(x => x.active && !x.subCity))).catch(() => {})
  }, [])

  // picking 1, 2 or 3 shows that many full forms; "more than 3" switches to the compact list
  const pickSize = k => {
    if (k === 'many') { setExpected(e => Math.max(4, e, complainants.length)); setSize('many'); return }
    const n = Number(k)
    setSize(k)
    setComplainants(l => {
      const kept = l.slice(0, Math.max(n, l.filter((p, i) => i === 0 || p.fullName.trim()).length))
      return kept.length >= n ? kept : [...kept, ...Array.from({ length: n - kept.length }, () => blankParty(l[0]?.workingStatus))]
    })
  }
  const setAt = (setter, i) => v => setter(l => l.map((x, k) => (k === i ? v : x)))
  const removeAt = (setter, i) => () => setter(l => l.filter((_, k) => k !== i))
  const setIssue = (i, patch) => setIssues(l => l.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const findChurch = name => churches.find(c => c.name.toLowerCase() === name.trim().toLowerCase())

  const toPayload = (p, label, needId, pk) => {
    const at = f => `[data-pk="${pk}"] [data-f="${f}"]`
    if (needId && p.workingStatus === 'CHURCH_MEMBER' && !(p.sebekaGubayeNo || '').trim()) throw new Problem(t('{x}: please enter the Sebeka Gubaye number.', { x: label }), at('id'))
    // the Employee ID is optional for now; a new one is created when the person has none
    const church = findChurch(p.churchName)
    if (!church) throw new Problem(t('{x}: please choose the church from the list (start typing its name).', { x: label }), at('church'))
    if (!p.phoneExempt && !p.phone.trim()) throw new Problem(t('{x}: please enter a phone number.', { x: label }), at('phone'))
    if (!p.fromSheet && !(p.middleName || '').trim()) throw new Problem(t('{x}: please enter the father’s name.', { x: label }), at('middle'))
    if (!p.fromSheet && !p.lastName.trim()) throw new Problem(t('{x}: please enter the grandfather’s name.', { x: label }), at('last'))
    const named = p.fromSheet ? {} : { title: p.title || null, firstName: p.firstName.trim(), middleName: (p.middleName || '').trim(), lastName: p.lastName.trim() }
    return { ...named, fullName: p.fullName.trim(), churchId: church.id, phone: p.phone.trim(), email: (p.email || '').trim() || null, messageLang: p.messageLang || 'AM', extraPhones: (p.extraPhones || []).map(x => x.trim()).filter(Boolean), phoneExempt: !!p.phoneExempt, workingStatus: p.workingStatus, employeeId: p.workingStatus === 'CHURCH_MEMBER' ? null : p.employeeId.trim() || null, sebekaGubayeNo: p.workingStatus === 'CHURCH_MEMBER' ? (p.sebekaGubayeNo || '').trim() || null : null }
  }

  const submit = async e => {
    e.preventDefault(); setErr(''); clearFlags()
    try {
      // for a big group, the people after the first use the first person's church and kind; empty lines are ignored
      const lead = complainants[0]
      const people = many
        ? [lead, ...rows.filter(r => r.fullName.trim() || r.phone.trim() || r.idNo.trim()).map(r => ({ ...blankParty(lead.workingStatus), fromSheet: true, churchName: lead.churchName, workingStatus: lead.workingStatus, fullName: r.fullName, phone: r.phone, employeeId: lead.workingStatus === 'CHURCH_MEMBER' ? '' : r.idNo, sebekaGubayeNo: lead.workingStatus === 'CHURCH_MEMBER' ? r.idNo : '' }))]
        : complainants
      const comp = people.map((p, i) => {
        if (!p.fullName.trim()) throw new Problem(t('{x}: please enter the name.', { x: t('Person {n} reporting', { n: i + 1 }) }), `[data-pk="c${i}"] [data-f="name"]`)
        return toPayload(p, t('Person {n} reporting', { n: i + 1 }), true, 'c' + i)
      })
      if (many && comp.length < expected && !(await askConfirm(t('Only {a} of {b} people are listed. Save the case now? You can add the others later from the case page.', { a: comp.length, b: expected }), { title: t('Not everyone is listed'), confirmText: t('Save anyway') }))) return
      const subj = subjects.filter(p => p.fullName.trim()).map((p, i) => toPayload(p, t('Person {n} it is about', { n: i + 1 }), false, 's' + i))
      if (files.length === 0) throw new Problem(t('Please attach at least one file (the letter, a scan or the evidence). Writing a description is optional.'), '[data-pk="files"]')
      if (!charity && topics.length > 0 && !topic) throw new Problem(t('Please choose the case title / type.'), '[data-pk="topic"]')
      if (sub && solved && !solution.trim()) throw new Problem(t('Please write what the sub-city did to solve it.'), '[data-pk="solution"]')
      setBusy(true)
      const payload = issues.map(i => ({
        category: i.category, description: i.description,
        departmentId: i.departmentId ? Number(i.departmentId) : null, returnOn: i.departmentId ? i.returnOn || null : null,
      }))
      const path = sub ? '/cases/submit' : '/cases'
      const body = { complainants: comp, subjects: subj, issues: payload, discussionNotes: notes, letterIssued: letter, kind: charity ? 'CHARITY' : 'ISSUE', topic: charity ? null : topic || null, expectedPeople: many ? expected : null, localSolution: sub && solved ? solution.trim() : null, clientRef: ref }
      let c
      try { c = await api(path, { method: 'POST', body }) }
      catch (x) {
        if (!x.network) throw x
        // no connection: keep the whole case (documents too) on this device; it is sent by itself when the internet is back
        await queueCase({ id: ref, owner: me.username, path, body, files, label: personName(comp[0]) + (comp.length > 1 ? ' +' + (comp.length - 1) : '') })
        celebrate({ tone: 'wait', title: t('Saved on this device'), message: t('There is no internet right now. The case will be sent by itself when the connection is back. You can keep working.') })
        clearDraft(); onQueued?.(); flush(me.username)
        return
      }

      // the case exists now, so attach the files one by one; a failed file never loses the case
      const failed = []
      for (const f of files) { try { await upload(`/cases/${c.id}/files`, f) } catch (x) { failed.push(f.name + ': ' + x.message) } }
      celebrate({ title: sub ? t('Case submitted') : t('Case registered successfully'), message: personName(comp[0]) + (comp.length > 1 ? ' ' + t('and {n} more', { n: comp.length - 1 }) : '') + ' — ' + (sub ? t('The diocese will review it.') : t('Give this code to the person so they can follow the case.')), code: fmtCode(c.code) })
      clearDraft(); onCreated(c.id, failed)
    } catch (x) {
      setErr(x.message)
      if (x instanceof Problem) setTimeout(() => flagField(x.sel, x.message.replace(/^[^:]+: /, '')), 0)
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="hint legend"><span className="req">*</span> {t('means required. Everything else is optional.')}</p>
      <h1>{sub ? t('Submit a case') : 'Register a case'}</h1>
      <p className="muted">{sub ? t('Cases from {x} stay with your sub-city. Send each issue to one of your departments, and send the case to the diocese when it needs the diocese.', { x: me.subCity || '' }) : 'Listen first, then record. A short code is created when you save.'}</p>
      {err && <div className="err">{err}</div>}
      <datalist id="church-list">{churches.map(c => <option key={c.id} value={c.name} label={c.subCity || ''} />)}</datalist>
      {churches.length === 0 && <div className="banner warn">No churches yet. {isFull(me.role) ? <a href="#" onClick={e => { e.preventDefault(); goChurches() }}>Add the church list first →</a> : 'Ask an administrator to add the church list.'}</div>}

      <div className="formgrid">
      <div className="card">
        <h2><span className="num">1</span>Who is reporting?</h2>
        <p className="hint">One employee, a group of employees asking together, or a church member who is not an employee. Add everyone who came.</p>
        <div className="sizepick" role="radiogroup" aria-label={t('How many people are reporting?')}>
          <span>{t('How many people are reporting?')}</span>
          {['1', '2', '3', 'many'].map(k => <button type="button" key={k} role="radio" aria-checked={size === k} className={'chip' + (size === k ? ' on' : '')} onClick={() => pickSize(k)}>{k === 'many' ? t('More than 3') : k}</button>)}
          {many && <label className="expect">{t('How many are expected?')}<input type="number" min={4} max={1000} value={expected} onChange={e => setExpected(Math.max(4, Math.min(1000, Number(e.target.value) || 4)))} /></label>}
        </div>
        {many ? (
          <>
            <PartyEditor title={t('Person 1')} party={complainants[0]} churches={churches} isAdmin={isFull(me.role)} sub={sub} pk="c0" needId autoFocus onChange={setAt(setComplainants, 0)} onRemove={null} />
            <GroupSheet rows={rows} onChange={setRows} expected={expected} idLabel={complainants[0].workingStatus === 'CHURCH_MEMBER' ? t('Sebeka Gubaye number') : t('Employee ID')} />
          </>
        ) : (
          <>
            {complainants.map((p, i) => (
              <PartyEditor key={i} pk={'c' + i} title={complainants.length > 1 ? t('Person {n}', { n: i + 1 }) : t('Person reporting')} party={p} churches={churches} isAdmin={isFull(me.role)} sub={sub} needId autoFocus={i === 0}
                onChange={setAt(setComplainants, i)} onRemove={complainants.length > 1 ? removeAt(setComplainants, i) : null} />
            ))}
            <button type="button" className="btn ghost" onClick={() => { setComplainants(l => [...l, blankParty(l[0]?.workingStatus)]); if (complainants.length >= 3) setSize('many') }}>Add another person (group)</button>
          </>
        )}
      </div>

      {!charity && topics.length > 0 && (
        <div className="card">
          <h2><span className="num">2</span>{t('Case title / type')}</h2>
          <p className="hint">{t('What is this visit about? Choose from the list. The administrator keeps the list in Settings.')}</p>
          <div data-pk="topic"><Select block value={topic} onChange={setTopic} label={t('Case title / type')} options={[{ value: '', label: t('Choose the case title / type') }, ...topics.map(x => ({ value: x.code, label: topicName(x.code) }))]} /></div>
        </div>
      )}

      <div className="card">
        <h2><span className="num">3</span>Who is it about? <small className="inl">(optional)</small></h2>
        <p className="hint">If the report is about an employee or a leader, add them here. Leave empty for a request or general matter.</p>
        {subjects.map((p, i) => (
          <PartyEditor key={i} pk={'s' + i} title={t('Person {n} it is about', { n: i + 1 })} party={p} churches={churches} isAdmin={isFull(me.role)} sub={sub}
            onChange={setAt(setSubjects, i)} onRemove={removeAt(setSubjects, i)} />
        ))}
        <button type="button" className="btn ghost" onClick={() => setSubjects(l => [...l, blankParty()])}>Add an employee or leader</button>
      </div>

      <div className="card">
        <h2><span className="num">4</span>{charity ? t('What help is needed?') : 'What are the issues?'}</h2>
        <p className="hint">{charity ? t('Write what the person needs and why. The desk decides how the church can help.') : 'Add each issue separately. Not sure yet? Choose “Not clear yet”.'}</p>
        {issues.map((it, i) => (
          <div className="issue" key={i}>
            <div className="top"><b>{t('Issue {n}', { n: i + 1 })}</b>{issues.length > 1 && <button type="button" className="btn x" onClick={() => setIssues(l => l.filter((_, k) => k !== i))}>Remove</button>}</div>
            {!charity && <label>{t('Which office’s work is this issue about?')}</label>}
            {!charity && <select value={it.category} onChange={e => setIssue(i, { category: e.target.value })}>
              {catOptions().filter(([k]) => k !== 'CHARITY').map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
            </select>}
            {!charity && <small className="muted" style={{ display: 'block', margin: '-4px 0 8px' }}>{t('For example Human Resources for salary, transfer or employment; Finance and Budget for money matters.')}{' '}{
              sub ? t('After saving, send it to one of your departments from the case page.')
                : FLOW.seraFinal && !boss ? t('This issue goes to Sera Askiyajie, who chooses the department.')
                : departments.length > 0 ? t('You can send it to a department below, or keep it with the desk for now.') : ''}</small>}
            <textarea data-pk={'issue' + i} rows={3} placeholder={charity ? t('What help does the person need?') : t('Describe the cause (optional)')} value={it.description} maxLength={4000} onChange={e => setIssue(i, { description: e.target.value })} />
            {!sub && (!FLOW.seraFinal || boss) && departments.length > 0 && (
              <div className="grid" style={{ marginTop: 8 }}>
                <div><label>Send to a department now? (optional)</label>
                  <select value={it.departmentId} onChange={e => setIssue(i, { departmentId: e.target.value })}>
                    <option value="">Keep with the desk for now</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}{d.handlesCategory === it.category ? ' ★' : ''}</option>)}
                  </select></div>
                {it.departmentId && <div style={{ gridColumn: '1 / -1' }}><label>{t('Appointment day')}</label><AppointmentPicker value={it.returnOn} onChange={v => setIssue(i, { returnOn: v })} /></div>}
              </div>
            )}
          </div>
        ))}
        {issues.length >= 3 && <div className="banner">{t('{n} issues in one case. Consider noting which one is most urgent.', { n: issues.length })}</div>}
        {!charity && <button type="button" className="btn ghost" onClick={() => setIssues(l => [...l, blankIssue()])}>Add another issue</button>}
        {sub && (
          <div className="solvedbox">
            <label className="chk"><input type="checkbox" checked={solved} onChange={e => setSolved(e.target.checked)} /> {t('We already solved this at the sub-city')}</label>
            {solved && <><textarea data-pk="solution" rows={3} value={solution} maxLength={4000} onChange={e => setSolution(e.target.value)} placeholder={t('What did the sub-city do?')} />
              <small className="muted">{t('The case is shared with the diocese with your solution, so the head diocese knows.')}</small></>}
          </div>
        )}
      </div>

      <div className="card">
        <h2><span className="num">5</span>Discussion &amp; letter</h2>
        <label>Discussion notes</label>
        <textarea rows={4} value={notes} maxLength={8000} onChange={e => setNotes(e.target.value)} placeholder="What was discussed and agreed…" />
        {!sub && <label className="check"><input type="checkbox" checked={letter} onChange={e => setLetter(e.target.checked)} /> A letter has been issued</label>}
      </div>

      <div className="card">
        <h2><span className="num">6</span>{t('Documents')} <span className="req">*</span></h2>
        <p className="hint" data-pk="files">{t('Attach the letter, scans or evidence. At least one file is required. They are saved with the case.')}</p>
        {files.map((f, k) => (
          <div className="filerow" key={k}><span className="iicon"><Icon name="file" /></span><div className="grow"><div className="fname">{f.name}</div><small>{fmtSize(f.size)}</small></div>
            <button type="button" className="btn ghost sm" onClick={() => previewFile(null, f.name, f.size, f)}>{t('Preview')}</button>
            <button type="button" className="btn x" onClick={() => setFiles(l => l.filter((_, j) => j !== k))}>Remove</button></div>
        ))}
        <label className="drop">Choose files (PDF, image, Word, Excel · up to 10 MB each)
          <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.txt" onChange={e => { const picked = Array.from(e.target.files); e.target.value = ''; setFiles(l => [...l, ...picked]) }} /></label>
      </div>

      </div>

      <div className="savebar">
        <p className="savehint"><span className="savedot" />{sub ? t('The case stays with your sub-city until you send it to the diocese.') : t('A case code is created when you save. You can print the receipt right after.')}</p>
        <button className="savebtn" disabled={busy}>
          {busy ? <span className="spin" aria-hidden="true" /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>}
          <span>{busy ? t('Saving…') : sub ? t('Submit the case') : t('Save case')}</span>
        </button>
      </div>
    </form>
  )
}
