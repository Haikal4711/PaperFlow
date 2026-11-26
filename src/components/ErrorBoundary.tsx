import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

const STORAGE_KEYS_TO_CLEAR = [
  'paperflow_makalah_v1',
  'paperflow_doc_makalah_v1',
  'paperflow_doc_laporan_v1',
  'paperflow_active_type_v1',
];

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('PaperFlow runtime error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetLocalData = () => {
    try {
      for (const key of STORAGE_KEYS_TO_CLEAR) {
        localStorage.removeItem(key);
      }
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.startsWith('paperflow_')) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#f8fafc',
            color: '#0f172a',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '24px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: '1.25rem' }}>Terjadi Kesalahan Tampilan</h2>
            <p style={{ margin: '0 0 16px', color: '#475569', lineHeight: 1.5 }}>
              Aplikasi mengalami error saat merender dokumen. Anda dapat memuat ulang halaman atau mereset data lokal yang tersimpan.
            </p>
            {this.state.error?.message && (
              <pre
                style={{
                  margin: '0 0 16px',
                  padding: '12px',
                  background: '#fef2f2',
                  color: '#991b1b',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.error.message}
              </pre>
            )}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  padding: '10px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Muat Ulang Halaman
              </button>
              <button
                type="button"
                onClick={this.handleResetLocalData}
                style={{
                  padding: '10px 16px',
                  borderRadius: '8px',
                  border: '1px solid #dc2626',
                  background: '#ffffff',
                  color: '#dc2626',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reset Data Lokal
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
