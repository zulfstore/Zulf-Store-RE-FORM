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

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F7F5] text-[#111111] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#D6D6D2] p-8 space-y-4 text-center">
            <h1 className="font-display text-xl font-bold">RE:FORM encountered a display error</h1>
            <p className="text-sm text-[#5C5C5C]">
              Please reload the page to continue. No saved orders were affected.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#111111] text-white text-sm font-semibold rounded-full hover:bg-[#262626] cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
