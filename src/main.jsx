import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, fontFamily: 'system-ui, sans-serif' }}>
          <h2 style={{ color: '#1D1D1F' }}>Something went wrong</h2>
          <button
            onClick={() => window.location.reload()}
            style={{ padding: '12px 28px', background: '#34C759', color: '#fff', border: 'none', borderRadius: 14, fontSize: '1rem', fontWeight: 600, cursor: 'pointer' }}
          >
            Reload Game
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
