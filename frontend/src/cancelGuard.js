import { askConfirm } from './dialog.js'
import { t } from './i18n.js'

/** Every Cancel button on a form or panel asks "are you sure?" first, because cancelling throws away what was typed.
 *  Works for all pages at once: the click is held, the question is shown, and the click goes through only on "yes". */
let passing = false

export function startCancelGuard() {
  document.addEventListener('click', e => {
    if (passing) return
    const b = e.target.closest && e.target.closest('button')
    if (!b || b.closest('[role="dialog"]')) return
    const label = (b.textContent || '').trim()
    if (label !== 'Cancel' && label !== t('Cancel')) return
    if (!b.closest('form, .iact, .card')) return
    e.preventDefault(); e.stopPropagation()
    askConfirm(t('Cancel and close this form? Everything you entered will be removed.'), { title: t('Are you sure?'), confirmText: t('Yes, remove it'), danger: true })
      .then(ok => { if (ok) { passing = true; try { b.click() } finally { passing = false } } })
  }, true)
}
