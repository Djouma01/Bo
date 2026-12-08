import React from 'react';
import { RefreshCw } from 'lucide-react';
import { BRAND_LOGO_SRC, BRAND_NAME, BRAND_SLOGAN } from '../lib/brand';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Une erreur inattendue est survenue.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090E] text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#12121A] border border-white/10 overflow-hidden text-center">
            <div className="h-[2px] w-full bg-gradient-to-r from-[#14B53A] via-[#FCD116] to-[#CE1126]" />
            <div className="p-6 space-y-4">
              <img
                src={BRAND_LOGO_SRC}
                alt={`Logo ${BRAND_NAME}`}
                className="w-16 h-16 rounded-2xl object-cover mx-auto border border-emerald-500/35"
              />
              <div>
                <h1 className="font-display text-2xl font-bold text-white">{BRAND_NAME}</h1>
                <p className="text-xs text-amber-300 mt-0.5">{BRAND_SLOGAN}</p>
              </div>
              <p className="text-sm text-zinc-300">
                Un problème temporaire est survenu lors de l&apos;affichage des données.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Recharger l&apos;application
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
