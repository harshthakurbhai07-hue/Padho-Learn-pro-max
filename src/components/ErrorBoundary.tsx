import React from "react";
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackLabel?: string;
  onResetRoute?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

const STORAGE_KEYS_TO_CLEAR = [
  "padho_learn_pro_state_v1",
  "padho_active_focus_session_v1",
  "padho_ht_fab_pos_v1",
];

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error
        ? error.message || error.name
        : typeof error === "string"
        ? error
        : "Unexpected error while loading this screen.";
    return { hasError: true, errorMessage: msg };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error("App ErrorBoundary caught:", error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
    this.props.onResetRoute?.();
  };

  handleHardReset = async () => {
    try {
      for (const key of STORAGE_KEYS_TO_CLEAR) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore storage restrictions
    }
    try {
      if ("caches" in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore SW/cache errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center bg-[#080d14] px-4 py-10 text-slate-100">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-rose-500/40 bg-[#0e1522] p-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {this.props.fallbackLabel || "Something went wrong"}
              </h2>
              <p className="text-xs text-slate-400">
                स्क्रीन लोड नहीं हो सकी — नीचे से एक टैप में ठीक करें।
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 font-mono text-[11px] text-rose-300 break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl btn-accent px-4 py-2.5 text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again / फिर खोलें
            </button>
            <button
              type="button"
              onClick={this.handleHardReset}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Cache & Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
