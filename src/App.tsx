import { useEffect, useState } from 'react';
import PortfolioClient from './components/PortfolioClient';
import AdminClient from './components/AdminClient';
import ErrorBoundary from './components/ErrorBoundary';

function isAdminHash(hash: string): boolean {
  const normalized = hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  return normalized === 'admin' || normalized === 'admin.html';
}

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  return normalized === '/admin' || normalized === '/admin.html';
}

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return isAdminHash(window.location.hash) || isAdminPath(window.location.pathname);
}

export default function App() {
  const [adminMode, setAdminMode] = useState<boolean>(() => isAdminLocation());

  useEffect(() => {
    const syncRoute = () => {
      const nextAdmin = isAdminLocation();
      setAdminMode(nextAdmin);
      if (nextAdmin) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setAdminMode(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <ErrorBoundary>
      {adminMode ? <AdminClient onBackToSite={navigateHome} /> : <PortfolioClient />}
    </ErrorBoundary>
  );
}
