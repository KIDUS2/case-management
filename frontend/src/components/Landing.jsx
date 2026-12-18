import Prefs from './Prefs.jsx'
import { useBrandName } from '../brand.js'
import PublicNotices from './PublicNotices.jsx'

const FEATURES = [
  ['', 'Register a case in minutes', 'Record who came, who it is about and what happened. A short code is created so anyone at the desk can find the case again.'],
  ['', 'Send issues to the right department', 'Each issue goes to the right main office of the diocese, with a return date. The office sees it in its own inbox.'],
  ['', 'Everyone is told at once', 'When a department resolves an issue, the person who registered it and the administrator are notified in the app.'],
  ['', 'Employee directory and ID cards', 'A 12-digit employee ID, photo, spiritual and secular education, service history and a printable card with a QR code.'],
  ['', 'Each person sees only their cases', 'Cases open only to the people who registered them, the departments they were sent to, and anyone the administrator adds.'],
  ['', 'Reports for the diocese', 'Cases per day, by status, by department and by church, so the diocese can see where help is needed.'],
]

const STEPS = [
  ['Register', 'The desk records who came and what happened. A short case code is created.'],
  ['Send to an office', 'The issue goes to the right main office with a return date.'],
  ['Appointment', 'The person gets a day and a spot, and a message in their own language.'],
  ['Decide', 'The office resolves the issue, or sends it on to the next level.'],
  ['Everyone is told', 'The person can check the case any time with the case number.'],
]

const FACTS = [
  ['24', 'main offices of the diocese'],
  ['2', 'languages: አማርኛ and English'],
  ['1', 'short code for every case'],
]

const FAQ = [
  ['How do I check my case?', 'Choose “Check my case”, type the case number from your message and the email or phone you gave. We send you a one-time code.'],
  ['Who can see a case?', 'Only the people who registered it, the offices it was sent to, and anyone the administrator adds.'],
  ['Which languages are used?', 'Amharic and English. Messages to a person go in the language they chose.'],
  ['What if I forget to sign out?', 'The app signs you out after 30 minutes without activity.'],
]

/** The first page people see: what the platform is for, and one clear way in. */
export default function Landing({ onLogin, onTrack, onVerify }) {
  const brand = useBrandName()
  return (
    <div className="landing">
      <header className="lhead">
        <div className="lbrand"><img src="/logo.png" alt="" /><span>{brand.org}</span></div>
        <div className="lright"><Prefs /><button className="btn sm lbtn" onClick={onLogin}>Login</button></div>
      </header>

      <section className="lhero">
        <div className="lhero-in">
          <div className="lcopy">
            <p className="lkicker">Ethiopian Orthodox Tewahedo Church</p>
            <h1>{brand.full}</h1>
            <p className="lam">የአዲስ አበባ ሀገረ ስብከት የጉዳይ አስተዳደር</p>
            <p className="llead">One place to receive, follow and close the cases that reach the diocese from its churches.</p>
            <div className="lcta">
              <button className="btn gold lbtn big" onClick={onLogin}>Login to the platform</button>
              {onTrack && <button className="btn ghost lbtn big" onClick={onTrack}>Check my case</button>}
            </div>
            <a className="lmore" href="#offers">What the platform offers ↓</a>
          </div>
          <div className="lx-side">
            <div className="seal-wrap"><img className="lseal" src="/logo.png" alt="Ethiopian Orthodox Tewahedo Church – Addis Ababa Diocese" /></div>
            <div className="lx-mock" aria-label="Example of a case">
              <div className="lx-mock-top"><b>K7M-2QX</b><span className="ccd-badge warn">Waiting</span></div>
              <small>Example case</small>
              <ul className="ccd-steps">
                <li className="done"><b>Registered</b></li>
                <li className="done"><b>Sent to an office</b></li>
                <li className="now"><b>Appointment</b></li>
                <li><b>Decision</b></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="ribbon" />
      </section>

      <PublicNotices />

      <section className="lx-facts" aria-label="At a glance">
        {FACTS.map(([n, label]) => <div key={label}><b>{n}</b><span>{label}</span></div>)}
      </section>

      <section className="loffers" id="offers">
        <h2>What the platform offers</h2>
        <div className="lgrid">
          {FEATURES.map(([icon, title, text]) => (
            <article className="lcard" key={title}>
              <span className="licon">{icon}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lx-how">
        <h2>How a case moves</h2>
        <ol className="lx-steps">
          {STEPS.map(([title, text], i) => <li key={title}><span className="lx-n">{i + 1}</span><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </section>

      <section className="lx-faq">
        <h2>Questions people ask</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>

      <section className="lband">
        <div>
          <h2>Ready to continue?</h2>
          <p>Sign in with the account the administrator gave you.</p>
        </div>
        <button className="btn gold big" onClick={onLogin}>Login to the platform</button>
      </section>

      <footer className="lfoot lx-foot">
        <div><b>Platform</b><button className="lx-link" onClick={onLogin}>Login</button>{onTrack && <button className="lx-link" onClick={onTrack}>Check my case</button>}{onVerify && <button className="lx-link" onClick={onVerify}>Check a letter</button>}</div>
        <div><b>About</b><a className="lx-link" href="#offers">What the platform offers</a></div>
        <p>© {new Date().getFullYear()} {brand.org}</p>
      </footer>
    </div>
  )
}
