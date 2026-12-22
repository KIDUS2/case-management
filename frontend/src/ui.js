export const STATUS = {
  OPEN: { label: 'Open', cls: 's-open', icon: '' },
  REFERRED: { label: 'In a department', cls: 's-ref', icon: '' },
  COURT: { label: 'In court', cls: 's-court', icon: '' },
  RESOLVED: { label: 'Resolved', cls: 's-ok', icon: '' },
}
/** Progress of a single issue. */
export const ISSUE_STATUS = {
  NEW: { label: 'With the desk', cls: 's-open', icon: '' },
  REFERRED: { label: 'In a department', cls: 's-ref', icon: '' },
  COURT: { label: 'In court', cls: 's-court', icon: '' },
  RESOLVED: { label: 'Resolved', cls: 's-ok', icon: '' },
}
/** Types of issue and sub-city come from Settings (loaded once after sign-in); these are what shows before that. */
const catStore = {
  HR: { label: 'HR management', icon: '', active: true },
  FINANCE: { label: 'Finance', icon: '', active: true },
  MANAGEMENT: { label: 'Management', icon: '', active: true },
  COURT: { label: 'Court matter', icon: '', active: true },
  UNCLEAR: { label: 'Not clear yet', icon: '', active: true },
}
/** Every issue type by code (switched-off ones too, so old cases still show). An unknown code shows as itself. */
export const CATEGORY = new Proxy(catStore, {
  get: (t0, k) => (k in t0 ? t0[k] : typeof k === 'string' ? { label: k, icon: '', active: false } : undefined),
})
/** The issue types that can be chosen right now, as [code, {label, icon}]. */
export const catOptions = () => Object.entries(catStore).filter(([, v]) => v.active)
/** "This person is" choices, filled from Settings: code -> name (all, so old records still show), and the codes that can be picked now. */
export const WORKING = {
  ACTIVE_EMPLOYEE: 'Active employee', LEADER_PRIEST: 'Leader / priest', RETIRED: 'Retired',
  SUSPENDED: 'Suspended', CONTRACT: 'Contract', VOLUNTEER: 'Volunteer',
  CHURCH_MEMBER: 'Church member (not an employee)',
}
const workingOn = new Set(Object.keys(WORKING))
export const workingOptions = () => Object.entries(WORKING).filter(([k]) => workingOn.has(k) && k !== 'LEFT')
/** Titles before a name (Ato, Kesis, Deacon ...), filled from Settings: code -> name, and the codes that can be picked now. */
export const TITLES = {}
const titlesOn = new Set()
export const titleOptions = () => Object.entries(TITLES).filter(([k]) => titlesOn.has(k))
export const titleName = code => (code && TITLES[code] ? t(TITLES[code]) : '')
/** How a person is written: title, then name. "Kesis Eyasu Teweold" */
export const personName = p => (p ? [titleName(p.title), p.fullName].filter(Boolean).join(' ') : '')
/** "Eyasu Teweold Gebre" -> { firstName: 'Eyasu', lastName: 'Teweold Gebre' } for people saved before the name was split. */
export const splitName = full => { const [first = '', ...rest] = (full || '').trim().split(/\s+/); return { firstName: first, lastName: rest.join(' ') } }
export const ROLES = { ADMIN: 'Administrator', OFFICER: 'Case officer', RECEPTION: 'Reception (door)', DEPARTMENT: 'Department staff', SUBCITY: 'Sub-city office', SERA_ASKIYAJIE: 'Sera Askiyajie (manager)', PAPAS: 'Papas', HR: 'HR (personnel office)', CASHIER: 'Cashier (takes payments)' }
export const REVIEW = { AT_SUBCITY: 'At the sub-city', PENDING: 'Awaiting review', ACCEPTED: 'Accepted', RETURNED: 'Returned' }
export const EVENT_ICON = { CREATED: '🆕', REFERRED: '', RESOLVED: '', COURT: '', COURT_ACK: '', ARRIVED: '', NOTE: '', LETTER: '', FILE: '', APPOINTMENT: '', SMS: '', HOLD: '', ESCALATED: '', INVESTIGATION: '', SUBCITY_REFERRAL: '' }
export const NOTE_ICON = { REFERRED: '', RESOLVED: '', COURT: '', ACCESS: '', INQUIRY: '', INQUIRY_DISPUTED: '', ESCALATION: '', URGENT: '', SUBMITTED: '', ACCEPTED: '', RETURNED: '↩', ESCALATED: '', INVESTIGATION: '', SUBCITY_REFERRAL: '', SUBCITY_REPLY: '', SUBCITY_SOLVED: '' }

/** Case codes are stored without the dash (SUJUJ6); people see SUJ-UJ6. */
export const dashCode = c => (/^[A-Z0-9]{6}$/.test(c || '') ? c.slice(0, 3) + '-' + c.slice(3) : c)
export const dashCodes = s => String(s || '').replace(/\bCase ([A-Z0-9]{6})\b/g, (m, c) => 'Case ' + dashCode(c))
/** Case flow switches, loaded once after sign-in (see App). While seraFinal is on, Sera Askiyajie closes every case. */
export const FLOW = { seraFinal: true, perm: { resolve: {} } }
export const isStaff = role => ['ADMIN', 'OFFICER', 'RECEPTION', 'SERA_ASKIYAJIE', 'PAPAS'].includes(role)
export const isDiocese = role => ['ADMIN', 'OFFICER', 'SERA_ASKIYAJIE', 'PAPAS'].includes(role)

import { t, locale, getLang, learnName } from './i18n.js'
import { isEC, ecText } from './ethcal.js'
const TZ = 'Africa/Addis_Ababa'
const isAm = () => getLang() === 'am'
/** The calendar day (in Addis Ababa) of an instant, as YYYY-MM-DD. */
const dayOf = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
export const fmtDate = iso => isEC()
  ? ecText(dayOf(iso), isAm()) + ', ' + new Date(iso).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', timeZone: TZ })
  : new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })
export const initial = s => (s || '?').trim()[0]?.toUpperCase() || '?'
/** K7M2QX -> K7M-2QX, easier to read out and write down */
export const fmtCode = c => (c && c.length > 3 ? c.slice(0, 3) + '-' + c.slice(3) : c || '')
export const names = list => (list.length > 2 ? list.slice(0, 2).join(', ') + ' +' + (list.length - 2) : list.join(', '))
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true } catch { return false }
}

/** Dates are Ethiopian local time (Addis Ababa) as YYYY-MM-DD. */
export const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Addis_Ababa' })
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const fmtDay = iso => isEC()
  ? new Date(iso + 'T00:00:00').toLocaleDateString(locale(), { weekday: 'short' }) + ', ' + ecText(iso, isAm(), { short: true })
  : new Date(iso + 'T00:00:00').toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' })
/** A plain date with the year, in the chosen calendar. */
export const fmtDayFull = d => (d ? (isEC() ? ecText(d, isAm()) : new Date(d + 'T00:00:00').toLocaleDateString(locale(), { dateStyle: 'medium' })) : '—')
/** Month and day only, for chart labels. */
export const fmtMonthDay = d => (isEC() ? ecText(d, isAm(), { short: true }) : new Date(d + 'T00:00:00').toLocaleDateString(locale(), { month: 'short', day: 'numeric' }))
export const dayDiff = iso => Math.round((new Date(iso + 'T00:00:00Z') - new Date(todayStr() + 'T00:00:00Z')) / 86400000)

export function ago(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return t('just now')
  if (s < 3600) return t('{n} min ago', { n: Math.floor(s / 60) })
  if (s < 86400) return t('{n} h ago', { n: Math.floor(s / 3600) })
  if (s < 86400 * 7) return t('{n} d ago', { n: Math.floor(s / 86400) })
  return fmtMonthDay(dayOf(iso))
}
export const fmtSize = n => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB')

/** 123456789012 -> 1234 5678 9012, like a national ID */
export const fmtId = id => (id && /^\d{12}$/.test(id) ? id.replace(/(\d{4})(?=\d)/g, '$1 ') : id || '')

/** The sub-city (sub-cities) that can be chosen right now; filled from Settings. */
export const SUB_CITIES = ['Addis Ketema', 'Akaki Kaliti', 'Arada', 'Bole', 'Gullele', 'Kirkos', 'Kolfe Keranio', 'Lideta', 'Lemi Kura', 'Nifas Silk-Lafto', 'Yeka']
/** The full lists as the server has them (with ids, both languages and use counts), for the Settings page. */
export const OPTION_LISTS = { issueTypes: [], subCities: [], workingStatuses: [], titles: [], requestTypes: [], caseTopics: [] }
/** Name of a case title/type by its code, in the language in use. */
export const topicName = code => { const x = (OPTION_LISTS.caseTopics || []).find(o => o.code === code); return x ? (getLang() === 'am' && x.labelAm ? x.labelAm : x.label) : (code || '') }

/** Put the lists from /api/options in place. Names show in Amharic when that language is on and an Amharic name exists. */
export function applyOptions(o) {
  const am = getLang() === 'am'
  const name = x => (am && x.labelAm ? x.labelAm : x.label)
  Object.keys(catStore).forEach(k => delete catStore[k])
  o.issueTypes.forEach(x => { catStore[x.code] = { label: name(x), icon: '', active: x.active } })
  o.issueTypes.forEach(x => learnName(x.label, x.labelAm))   // server texts name issue types in English: "Human Resources issue resolved…"
  SUB_CITIES.length = 0
  o.subCities.filter(x => x.active).forEach(x => SUB_CITIES.push(x.code))
  if (o.workingStatuses?.length) {
    Object.keys(WORKING).forEach(k => delete WORKING[k]); workingOn.clear()
    o.workingStatuses.forEach(x => { WORKING[x.code] = name(x); if (x.active) workingOn.add(x.code) })
  }
  if (o.titles) {
    Object.keys(TITLES).forEach(k => delete TITLES[k]); titlesOn.clear()
    o.titles.forEach(x => { TITLES[x.code] = name(x); if (x.active) titlesOn.add(x.code) })
  }
  OPTION_LISTS.workingStatuses = o.workingStatuses || []
  OPTION_LISTS.issueTypes = o.issueTypes
  OPTION_LISTS.subCities = o.subCities
  OPTION_LISTS.requestTypes = o.requestTypes || []
  OPTION_LISTS.caseTopics = o.caseTopics || []
  OPTION_LISTS.positions = o.positions || []
}

/** The administrator, Sera Askiyajie and Papas have full access. */
export const isFull = role => ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS'].includes(role)

/** True once any issue of the case has left the reception desk (sent on, passed up or finished); from then on reception only looks. */
export const receptionLocked = (me, c) => me.role === 'RECEPTION' && (c.issues || []).some(i => i.status !== 'NEW' || i.handlerLevel > 0 || !!i.departmentId)

/** Tells a department which cases come before this one in its line, so it knows what to finish first. */
export const aheadNote = i => {
  const list = (i.aheadCodes || []).join(', ')
  const more = (i.queuePosition || 1) - 1 - (i.aheadCodes || []).length
  return (list
    ? ((i.aheadCodes.length === 1 && more <= 0) ? t('Case {c} is ahead of this one in your line. Finish it first.', { c: list })
      : t('These cases are ahead of this one in your line: {c}{m}. Finish them first.', { c: list, m: more > 0 ? t(' and {n} more', { n: more }) : '' }))
    : t('Please finish the cases ahead of this one first.'))
    + ' ' + t('If one of them must wait, set it aside. Or ask the administrator, Sera Askiyajie or Papas to mark this one urgent.')
}
