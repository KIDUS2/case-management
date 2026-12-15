import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { t, getLang } from '../i18n.js'
import { fmtDate, todayStr } from '../ui.js'

const money = n => Number(n || 0).toLocaleString(getLang() === 'am' ? 'am-ET' : undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const STATE = { SENT: ['s-ref', 'Sent'], AT_SUBCITY: ['s-ref', 'At the sub-city'], CONFIRMED: ['s-ok', 'Received by the diocese'] }

/** One church: what it earned, what it sent, and the buttons to record more. */
function ChurchPanel({ row, me, period, settings, onChanged, onClose }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [mode, setMode] = useState('')
  const [f, setF] = useState({ period: period.length === 7 ? period : todayStr().slice(0, 7), amount: '', text: '', note: '' })
  const [busy, setBusy] = useState(false)
  const canWrite = ['ADMIN', 'OFFICER', 'SUBCITY'].includes(me.role)
  const load = () => api(`/contributions/church/${row.churchId}?period=${period}`).then(setList).catch(e => setErr(e.message))
  useEffect(() => { load() }, [row.churchId, period]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      await api(mode === 'income' ? '/contributions/income' : '/contributions/payments', { method: 'POST', body: mode === 'income'
        ? { churchId: row.churchId, period: f.period, amount: Number(f.amount), source: f.text, note: f.note }
        : { churchId: row.churchId, period: f.period, amount: Number(f.amount), reference: f.text, note: f.note } })
      setMode(''); setF({ ...f, amount: '', text: '', note: '' }); await load(); onChanged()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const act = async (path, id) => { setErr(''); try { await api(`/contributions/${path}/${id}`, { method: path === 'income' ? 'DELETE' : 'POST' }); await load(); onChanged() } catch (x) { setErr(x.message) } }
  return (
    <div className="card">
      <div className="xf-top"><div><h2>{row.church}</h2><p className="muted">{row.subCity || ''}</p></div><button className="btn ghost sm" onClick={onClose}>{t('Close')}</button></div>
      {err && <div className="err">{err}</div>}
      {canWrite && !mode && <div className="iact"><button className="btn sm" onClick={() => setMode('income')}>{t('Record income')}</button><button className="btn sm" onClick={() => setMode('payment')}>{settings.route === 'VIA_SUBCITY' ? t('Record the share sent to the sub-city') : t('Record the share sent to the diocese')}</button></div>}
      {mode && (
        <form onSubmit={save}>
          <div className="xf-grid">
            <div><label>{t('Month')}</label><input type="month" required value={f.period} onChange={e => setF({ ...f, period: e.target.value })} /></div>
            <div><label>{t('Amount (Birr)')}</label><input type="number" min="0.01" step="0.01" required value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
            <div><label>{mode === 'income' ? t('Where it came from (optional)') : t('Receipt or bank reference (optional)')}</label><input maxLength={120} value={f.text} onChange={e => setF({ ...f, text: e.target.value })} /></div>
          </div>
          <label>{t('Note (optional)')}</label><input maxLength={300} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
          <div className="iact"><button className="btn sm" disabled={busy}>{t('Save')}</button><button type="button" className="btn ghost sm" onClick={() => setMode('')}>{t('Cancel')}</button></div>
        </form>
      )}
      {list && list.length === 0 && <p className="muted">{t('Nothing recorded for this period.')}</p>}
      {(list || []).map(x => {
        const [cls, label] = STATE[x.status] || ['', '']
        return (
          <div className="ltr-row" key={x.type + x.id}>
            <div><b>{x.type === 'INCOME' ? t('Income') : t('Share sent') + ' → ' + (x.paidTo === 'SUBCITY' ? t('sub-city') : t('diocese'))}</b> · {money(x.amount)} {t('Birr')} {x.status && <span className={'badge ' + cls}>{t(label)}</span>}
              <small className="muted">{x.period} · {x.text ? x.text + ' · ' : ''}{x.by} · {fmtDate(x.at)}{x.confirmedBy ? ' · ' + t('confirmed by {u}', { u: x.confirmedBy }) : ''}</small></div>
            <div className="iact">
              {x.type === 'PAYMENT' && x.status === 'SENT' && x.paidTo === 'SUBCITY' && me.role === 'SUBCITY' && <button className="btn sm" onClick={() => act('payments', x.id + '/received')}>{t('We received it')}</button>}
              {x.type === 'PAYMENT' && ['ADMIN', 'SERA_ASKIYAJIE', 'PAPAS'].includes(me.role) && ((x.status === 'SENT' && x.paidTo === 'DIOCESE') || x.status === 'AT_SUBCITY') && <button className="btn sm" onClick={() => act('payments', x.id + '/confirm')}>{t('Confirm it arrived')}</button>}
              {x.type === 'INCOME' && me.role === 'ADMIN' && <button className="btn x" onClick={() => act('income', x.id)}>{t('Delete')}</button>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Optional feature: church income and the share (default 20%) sent up to the diocese, directly or through the sub-city. */
export default function Contributions({ me }) {
  const [month, setMonth] = useState(todayStr().slice(0, 7))
  const [whole, setWhole] = useState(false)
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [v, setV] = useState(0)
  const period = whole ? month.slice(0, 4) : month
  useEffect(() => { api('/contributions/summary?period=' + period).then(d => { setData(d); setErr('') }).catch(e => setErr(e.message)) }, [period, v])
  const rows = useMemo(() => (data?.rows || []).filter(r => (r.church + ' ' + (r.subCity || '')).toLowerCase().includes(q.trim().toLowerCase())), [data, q])
  const s = data?.settings
  return (
    <>
      <h1>{t('Church income and contributions')}</h1>
      {s && <p className="muted">{t('Each church records what it earns. {p}% of it goes to the diocese {r}.', { p: s.percent, r: s.route === 'VIA_SUBCITY' ? t('through the sub-city') : t('directly') })}</p>}
      {err && <div className="err">{err}</div>}
      <div className="xf-filter">
        <div className="chips">
          <button className={'chip' + (!whole ? ' on' : '')} onClick={() => setWhole(false)}>{t('One month')}</button>
          <button className={'chip' + (whole ? ' on' : '')} onClick={() => setWhole(true)}>{t('Whole year')}</button>
        </div>
        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} aria-label={t('Month')} />
        <input className="search" placeholder={t('Search a church or sub-city…')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {data && (
        <div className="hr-sum">
          <div><b>{money(data.income)}</b><span>{t('Income recorded')}</span></div>
          <div><b>{money(data.due)}</b><span>{t('Share due ({p}%)', { p: s.percent })}</span></div>
          <div><b>{money(data.paid)}</b><span>{t('Share sent')}</span></div>
          <div className={data.due - data.paid > 0.004 ? 'warn' : ''}><b>{money(data.due - data.paid)}</b><span>{t('Still to send')}</span></div>
          <div><b>{money(data.confirmed)}</b><span>{t('Received by the diocese')}</span></div>
        </div>
      )}
      {open && <ChurchPanel row={open} me={me} period={period} settings={s} onChanged={() => setV(x => x + 1)} onClose={() => setOpen(null)} />}
      <div className="card">
        <table className="rank"><thead><tr><th>{t('Church')}</th><th className="r">{t('Income')}</th><th className="r">{t('Share due')}</th><th className="r">{t('Sent')}</th><th className="r">{t('Balance')}</th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.churchId} onClick={() => setOpen(r)} style={{ cursor: 'pointer' }}>
              <td><b>{r.church}</b>{r.subCity ? <small className="muted"> · {r.subCity}</small> : null}</td>
              <td className="r">{money(r.income)}</td><td className="r">{money(r.due)}</td><td className="r">{money(r.paid)}</td>
              <td className="r" style={r.balance > 0.004 ? { fontWeight: 700 } : undefined}>{money(r.balance)}</td>
            </tr>))}</tbody></table>
        {data && rows.length === 0 && <p className="muted">{t('No church matches.')}</p>}
      </div>
    </>
  )
}
