// The logo can be replaced in Settings. Every <img> that shows the built-in emblem is swapped for the custom one.
const BUILT_IN = ['/logo.png']
let custom = ''

const swap = root => (root.querySelectorAll ? root : document).querySelectorAll('img').forEach(img => {
  const src = img.getAttribute('src') || ''
  if (custom && BUILT_IN.includes(src)) img.setAttribute('src', custom)
  else if (!custom && img.dataset.builtin && src !== img.dataset.builtin) img.setAttribute('src', img.dataset.builtin)
  if (BUILT_IN.includes(src)) img.dataset.builtin = src
})

export function setLogo(info) {
  custom = info && info.custom ? '/api/public/brand/logo?v=' + info.version : ''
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
