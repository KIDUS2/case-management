import { Component } from 'react'

/** If one page breaks, the menu stays and the page says what went wrong (instead of a blank screen). */
export default class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { try { console.error('Page error:', error) } catch { /* ignore */ } }
  render() {
    if (!this.state.error) return this.props.children
    const msg = String((this.state.error && (this.state.error.message || this.state.error)) || 'Unknown error')
    return (
      <div className="card" role="alert">
        <h2>This page could not be shown</h2>
        <p className="muted">Please reload the page. If it happens again, send this line to the developer:</p>
        <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'var(--card)', padding: 10, borderRadius: 8 }}>{msg}</pre>
        <button type="button" className="btn" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}
