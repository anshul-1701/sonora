import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed && parsed.error) {
          friendly = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F3F1ED] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#131518] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold font-display">Something interrupted playback</h2>
            <p className="text-sm text-[#A1A6B0] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#E07A3D] text-[#0B0C0E] rounded-lg hover:bg-[#EA8A4F] transition-colors cursor-pointer"
            >
              Reload Sonora
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
