import React from 'react';

export class PageErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <section className="page" role="alert" data-testid="page-error-boundary">
          <div className="panel" style={{ maxWidth: 640, margin: '2rem auto', padding: '1.5rem' }}>
            <span className="eyebrow">View recovery</span>
            <h2>This view hit an unexpected error</h2>
            <p style={{ color: 'var(--muted, var(--occ-muted))' }}>
              {this.state.error?.message || 'Something went wrong while rendering this screen.'}
            </p>
            <div className="button-row" style={{ marginTop: '1rem' }}>
              <button
                type="button"
                className="primary compact"
                onClick={() => this.setState({ error: null })}
              >
                Try again
              </button>
              {typeof this.props.onGoHome === 'function' && (
                <button
                  type="button"
                  className="secondary compact"
                  onClick={() => {
                    this.setState({ error: null });
                    this.props.onGoHome();
                  }}
                >
                  Back to Dashboard
                </button>
              )}
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
