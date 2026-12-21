import React from 'react';
import { Button } from './ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi gangguan pada tampilan aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('LIMENA UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center px-4">
          <div className="max-w-md w-full rounded-none border border-[#141414] bg-[#FFFFFF] p-8 space-y-4">
            <p className="type-eyebrow text-[#6B1D2A]">
              Pemulihan Aplikasi
            </p>
            <h1 className="font-display text-2xl font-normal text-[#141414]">
              Halaman mengalami kendala tak terduga
            </h1>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              {this.state.errorMessage}
            </p>
            <div className="pt-2 flex gap-3">
              <Button
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.assign('/');
                }}
              >
                Kembali ke Beranda
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
