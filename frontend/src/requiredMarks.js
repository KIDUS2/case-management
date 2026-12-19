/** Puts a red * after the name of every field that must be filled in, on every page.
 *  A label is marked when the field that follows it (before the next label) is required. */
const FIELD = 'input, select, textarea, [data-required]'
const isReq = el => el.required || el.classList.contains('ecreq') || el.hasAttribute('data-required')

function mark(label) {
  if (label.querySelector('input, select, textarea') || label.querySelector('.req')) return // checkbox labels, or an existing manual *
  let n = label.nextElementSibling, need = false
  while (n && n.tagName !== 'LABEL') {
    const fields = n.matches(FIELD) ? [n] : [...n.querySelectorAll(FIELD)]
    if (fields.some(isReq)) { need = true; break }
    if (fields.length) break
    n = n.nextElementSibling
  }
  if (need !== label.classList.contains('req-mark')) label.classList.toggle('req-mark', need)
}

export function startRequiredMarks() {
  let queued = false
  const run = () => { queued = false; document.querySelectorAll('label').forEach(mark) }
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(run) } }
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['required', 'class'] })
  later()
}
