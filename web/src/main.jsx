import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import ClientPortal from './components/ClientPortal.jsx';
import './index.css';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected display error.',
    };
  }

  handleResetWorkspace = () => {
    try {
      localStorage.removeItem('briefready_session_v1');
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#DCEBFF] text-[#102C59] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#B8D4FF] p-6 shadow-lg space-y-4">
            <h1 className="font-display text-xl font-bold text-[#102C59]">
              BriefReady ran into a display error
            </h1>
            <p className="text-sm text-[#506B94] leading-relaxed">
              {this.state.message || 'Something prevented the workspace from loading cleanly.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleResetWorkspace}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1646A5] rounded-xl cursor-pointer"
              >
                Reset &amp; Reload Workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 text-xs font-semibold text-[#102C59] bg-[#EFF6FF] border border-[#B8D4FF] hover:border-[#2563EB] rounded-xl cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RootRouter() {
  const [hash, setHash] = React.useState(() => window.location.hash);

  React.useEffect(() => {
    const handleHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const isPortal = hash.startsWith('#portal=');
  return isPortal ? <ClientPortal token={hash.slice(8)} /> : <App />;
}

createRoot(document.getElementById('root')).render(
  <AppErrorBoundary>
    <RootRouter />
  </AppErrorBoundary>
);
