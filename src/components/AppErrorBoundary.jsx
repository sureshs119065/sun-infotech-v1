import { Component } from 'react'

/* 8D: root boundary. A crash anywhere shows a calm recovery screen instead of a blank page.
   Logs only the error message (no user data). */
export default class AppErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.error('[App crash]', error?.message || error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#F5F3EF', color: '#111', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <div>
          <h1 style={{ fontSize: 26, letterSpacing: '0.08em', margin: '0 0 8px' }}>Sun Infotech</h1>
          <p style={{ margin: '0 0 20px', color: '#333' }}>Something went wrong. Please try again.</p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => window.location.reload()} style={{ minHeight: 44, padding: '0 24px', border: 0, borderRadius: 999, background: '#111', color: '#fff', fontWeight: 600, fontSize: 16 }}>Reload</button>
            <a href="/" onClick={() => { try { localStorage.removeItem('technest-ui') } catch { /* ignore */ } }} style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 24px', borderRadius: 999, border: '2px solid #111', color: '#111', fontWeight: 600, textDecoration: 'none' }}>Reset display settings</a>
          </div>
        </div>
      </main>
    )
  }
}
