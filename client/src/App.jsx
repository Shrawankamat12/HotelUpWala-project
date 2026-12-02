import { Component, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppRoutes from './app/AppRoutes.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="wrap error-boundary">
          <span className="eyebrow">A little pause</span>
          <h1>We couldn't load this page.</h1>
          <p>Please refresh and try again.</p>
          <button className="huw-btn" onClick={() => window.location.reload()}>
            Refresh page
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}

function RoutedApp({ children }) {
  useEffect(() => {
    const handleError = (event) => {
      if (event.reason) console.error('Unhandled application error:', event.reason);
    };
    window.addEventListener('unhandledrejection', handleError);
    return () => window.removeEventListener('unhandledrejection', handleError);
  }, []);

  return (
    <AppErrorBoundary>
      <ScrollToTop />
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3800,
          style: { borderRadius: '12px', fontFamily: 'Poppins, sans-serif', fontSize: '14px' },
          success: { iconTheme: { primary: '#16845b', secondary: '#fff' } },
          error: { iconTheme: { primary: '#c83e3e', secondary: '#fff' } },
        }}
      />
      {children || <AppRoutes />}
    </AppErrorBoundary>
  );
}

export default function App({ children }) {
  return <RoutedApp>{children}</RoutedApp>;
}
