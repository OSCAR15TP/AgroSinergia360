import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = window.location.origin;
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8f7f4] px-6 text-center dark:bg-[#09090b]">
          <div className="max-w-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-grove-100 text-grove-600 dark:bg-grove-950/60 dark:text-grove-300">
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold text-earth-900 mb-2 dark:text-zinc-100">Algo salió mal</h1>
            <p className="text-sm text-earth-500 mb-6 dark:text-zinc-400">
              Ocurrió un error al cargar la aplicación. Tu sesión está segura. Puedes intentar recargar la página.
            </p>
            <button onClick={this.handleReload} className="btn-primary">
              Recargar aplicación
            </button>
            {this.state.error && (
              <p className="mt-4 text-xs text-earth-400 font-mono break-all dark:text-zinc-500">
                {this.state.error.message}
              </p>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
