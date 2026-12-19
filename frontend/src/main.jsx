import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import FilePreview from './components/FilePreview.jsx'
import Dialogs from './components/Dialogs.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './styles.css'
import './kit.css'
import { startTranslator, restoreDraft } from './i18n.js'
import { startBrand } from './brand.js'
import { startRequiredMarks } from './requiredMarks.js'
import { startCancelGuard } from './cancelGuard.js'
createRoot(document.getElementById('root')).render(<><ErrorBoundary><App /></ErrorBoundary><Dialogs /><FilePreview /></>)
startTranslator()
restoreDraft()
startBrand()
startRequiredMarks()
startCancelGuard()

// A normal mouse wheel only scrolls up and down, so a sideways strip (menu tabs, HR tabs, wide tables) could not be moved with it.
// Over such a strip the wheel now moves it sideways; anywhere else the page scrolls as usual.
document.addEventListener('wheel', e => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
  for (let el = e.target; el && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const cs = getComputedStyle(el)
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return   // it scrolls up and down itself
    if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) {
      const max = el.scrollWidth - el.clientWidth
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return   // at the end: let the page scroll
      el.scrollLeft += e.deltaY; e.preventDefault(); return
    }
  }
}, { passive: false })

// the app opens without internet after the first visit
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
