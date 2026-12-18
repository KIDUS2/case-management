import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { t } from '../i18n.js'
import { applyOptions } from '../ui.js'
import { ListEditor } from './Settings.jsx'

/** The personnel office keeps the list of positions people can hold. */
export default function Positions() {
  const [lists, setLists] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const load = async () => { const o = await api('/options'); applyOptions(o); setLists(o) }
  useEffect(() => { load().catch(x => setErr(x.message)) }, [])
  return (
    <div>
      {err && <div className="err">{err}</div>}
      {ok && <div className="okmsg">{ok}</div>}
      {lists && <ListEditor kind="POSITION" withIcon={false} title={t('Positions')} hint={t('The choices shown for “Position” on an employee. Add your own, rename or switch one off. Positions already used by people cannot be deleted.')} list={lists.positions || []} onChange={load} setErr={setErr} setOk={setOk} />}
    </div>
  )
}
