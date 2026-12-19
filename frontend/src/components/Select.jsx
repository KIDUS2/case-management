import { useEffect, useRef, useState } from 'react'

/**
 * Filter dropdown that matches the date filter: a button that opens a listbox.
 * options: [{ value, label }]; the option whose value is '' is the "no filter" choice.
 */
export default function Select({ value, onChange, options: allOptions, label, block = false, className = '', searchable: wantSearch, required = false }) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const full = allOptions
  const searchable = wantSearch ?? allOptions.length > 8   // long lists get a search box
  const options = searchable && term.trim() ? allOptions.filter(o => String(o.label).toLowerCase().includes(term.trim().toLowerCase())) : allOptions
  const [cur, setCur] = useState(0)
  const box = useRef(null)
  const idx = Math.max(0, options.findIndex(o => String(o.value) === String(value)))
  const sel = full.find(o => String(o.value) === String(value)) || full[0]
  const active = sel && String(sel.value) !== ''

  useEffect(() => {
    if (!open) return
    const down = e => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [open])
  useEffect(() => { if (open) setCur(idx) }, [open]) // eslint-disable-line
  useEffect(() => { if (!open) setTerm('') }, [open])
  useEffect(() => { setCur(0) }, [term])

  const choose = i => { const o = options[i]; if (o) onChange(o.value); setOpen(false) }
  const key = e => {
    if (e.key === 'Escape') { setOpen(false); return }
    if (e.key === ' ' && e.target.tagName === 'INPUT') return
    const move = d => { e.preventDefault(); if (!open) { setOpen(true); return } setCur(c => Math.min(options.length - 1, Math.max(0, c + d))) }
    if (e.key === 'ArrowDown') move(1)
    else if (e.key === 'ArrowUp') move(-1)
    else if (e.key === 'Home' && open) { e.preventDefault(); setCur(0) }
    else if (e.key === 'End' && open) { e.preventDefault(); setCur(options.length - 1) }
    else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); choose(cur) }
  }

  return (
    <div className={'sfx' + (block ? ' block' : '') + ' ' + className} ref={box} onKeyDown={key} data-required={required ? '' : undefined}>
      <button type="button" className={'sfx-btn' + (active ? ' on' : '')} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(o => !o)}>
        <span className="sfx-val">{sel ? sel.label : ''}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4.2 6 8l4-3.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="sfx-list" role="listbox" aria-label={label}>
          {searchable && <li className="sfx-find" onMouseDown={e => e.stopPropagation()}><input autoFocus value={term} onChange={e => setTerm(e.target.value)} placeholder="Search…" aria-label="Search" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); choose(cur) } }} /></li>}
          {options.length === 0 && <li className="sfx-none">No match</li>}
          {options.map((o, i) => (
            <li key={String(o.value)} role="option" aria-selected={i === idx} className={(i === idx ? 'sel ' : '') + (i === cur ? 'cur' : '')}
              onMouseEnter={() => setCur(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}>
              <span>{o.label}</span>
              {i === idx && <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 7.4 2.7 2.7L11 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
