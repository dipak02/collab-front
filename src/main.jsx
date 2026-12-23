import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// A deployment can replace old hashed chunks while a tab is still open.
// Retry once so Vite can fetch the current entry and chunk manifest.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  const retryKey = 'collab:chunk-reload-attempted'
  try {
    if (sessionStorage.getItem(retryKey)) return
    sessionStorage.setItem(retryKey, '1')
  } catch {
    // Storage may be disabled; a single reload is still useful.
  }
  window.location.reload()
})
window.setTimeout(() => {
  try {
    sessionStorage.removeItem('collab:chunk-reload-attempted')
  } catch {
    // Storage may be disabled.
  }
}, 30_000)

class AppErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="grid min-h-dvh place-items-center bg-app-bg px-6">
          <section className="surface max-w-md p-6 text-center" role="alert">
            <h1 className="text-xl font-bold text-heading">This page could not be loaded</h1>
            <p className="mt-2 text-sm leading-6 text-muted">Refresh the page to try again. Your saved workspace data is not affected.</p>
            <button type="button" className="btn btn-primary mt-5" onClick={() => window.location.reload()}>
              Refresh page
            </button>
          </section>
        </main>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
