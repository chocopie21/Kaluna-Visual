import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            padding: '24px',
            backgroundColor: 'var(--color-paper, #080809)',
            color: 'var(--color-ink, #f5f3ee)',
            textAlign: 'center',
            fontFamily: 'var(--font-body, system-ui, sans-serif)'
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Terjadi kendala saat memuat tampilan</h2>
          <p style={{ margin: 0, opacity: 0.75, maxWidth: '42ch' }}>
            Silakan muat ulang halaman. Jika masalah berlanjut, hubungi mnafi151@gmail.com.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              borderRadius: '999px',
              border: 'none',
              backgroundColor: 'var(--color-accent, #e62e21)',
              color: '#ffffff',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Muat Ulang Halaman
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
