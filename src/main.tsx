import React, { Component, type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nContext';
import App from './App';
import './index.css';

// Debug: confirm script execution
console.log('[art-atlas] main.tsx loaded');

// Global error capture
window.addEventListener('error', (e) => {
  console.error('[art-atlas] global error:', e.error);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[art-atlas] unhandled rejection:', e.reason);
});

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null; stack: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, stack: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error, stack: '' };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[art-atlas] ErrorBoundary caught:', error, info);
    this.setState({ stack: info.componentStack || '' });
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          height: '100vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif', padding: 40, background: '#f8f8f8',
        }}>
          <h1 style={{ fontSize: 18, marginBottom: 12, color: '#d32f2f' }}>Application Error</h1>
          <pre style={{
            fontSize: 13, maxWidth: 700, whiteSpace: 'pre-wrap',
            background: '#fff', padding: 16, borderRadius: 8,
            border: '1px solid #e0e0e0', color: '#555', marginBottom: 16,
          }}>{this.state.error?.message || 'Unknown error'}</pre>
          {this.state.stack && (
            <details style={{ maxWidth: 700, width: '100%' }}>
              <summary style={{ fontSize: 13, color: '#999', cursor: 'pointer', marginBottom: 8 }}>Component Stack</summary>
              <pre style={{
                fontSize: 11, whiteSpace: 'pre-wrap',
                background: '#fff', padding: 16, borderRadius: 8,
                border: '1px solid #e0e0e0', color: '#777',
                maxHeight: 300, overflow: 'auto',
              }}>{this.state.stack}</pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
console.log('[art-atlas] root element:', rootEl ? 'found' : 'MISSING!');

if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <ErrorBoundary>
        <HashRouter>
          <I18nProvider>
            <App />
          </I18nProvider>
        </HashRouter>
      </ErrorBoundary>
    </React.StrictMode>
  );
  console.log('[art-atlas] React render called');
} else {
  document.body.innerHTML = '<div style="padding:40px;font-family:system-ui;"><h1>Error: #root element not found</h1></div>';
}
