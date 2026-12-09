// The logo can be replaced in Settings. Every <img> that shows the built-in emblem is swapped for the custom one.
const BUILT_IN = ['/logo.png']
import { useSyncExternalStore } from 'react'
import { getLang } from './i18n.js'

let custom = ''
let names = null // { name, nameAm, org, orgAm } from the server; null until loaded
const listeners = new Set()
const subscribe = f => { listeners.add(f); return () => listeners.delete(f) }
const FALLBACK = { name: 'Client Management System', nameAm: 'የባለጉዳይ አስተዳደር ሥርዓት', org: 'Addis Ababa Diocese', orgAm: 'የአዲስ አበባ ሀገረ ስብከት' }

/** The system name and organisation, in the language the person chose. Re-renders when the administrator changes them. */
export function useBrandName() {
  const n = useSyncExternalStore(subscribe, () => names, () => names) || FALLBACK
  const am = getLang() === 'am'
  const name = (am ? n.nameAm : n.name) || n.name, org = (am ? n.orgAm : n.org) || n.org
  return { name, org, full: org + ' ' + name }
}

const swap = root => (root.querySelectorAll ? root : document).querySelectorAll('img').forEach(img => {
  const src = img.getAttribute('src') || ''
  if (custom && BUILT_IN.includes(src)) img.setAttribute('src', custom)
  else if (!custom && img.dataset.builtin && src !== img.dataset.builtin) img.setAttribute('src', img.dataset.builtin)
  if (BUILT_IN.includes(src)) img.dataset.builtin = src
})

export function setLogo(info) {
  custom = info && info.custom ? '/api/public/brand/logo?v=' + info.version : ''
  if (info && info.name) {
    names = { name: info.name, nameAm: info.nameAm, org: info.org, orgAm: info.orgAm }
    const am = getLang() === 'am'
    document.title = (am ? info.orgAm : info.org) + ' – ' + (am ? info.nameAm : info.name)
    listeners.forEach(f => f())
  }
  swap(document)
}

export async function startBrand() {
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'attributes') swap(m.target.parentNode || document)
      else m.addedNodes.forEach(n => n.nodeType === 1 && (n.tagName === 'IMG' ? swap(n.parentNode) : swap(n)))
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })
  try { setLogo(await (await fetch('/api/public/brand')).json()) } catch { /* keep the built-in emblem */ }
}
