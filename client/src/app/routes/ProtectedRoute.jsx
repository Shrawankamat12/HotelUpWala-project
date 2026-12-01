import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from '../../components/ui/LoadingState.jsx';

export function ProtectedRoute({ children, audience = 'customer', loginPath, requiredRole }) {
  const auth = useAuth(audience);
  const location = useLocation();

  useEffect(() => {
    if (!auth.initialized && !auth.loading) auth.ensureSession();
  }, [auth]);

  if (!auth.initialized || auth.loading) return <PageLoader message="Checking your account..." />;
  if (!auth.isAuthenticated || (requiredRole && auth.user?.role !== requiredRole)) {
    return <Navigate to={loginPath || (audience === 'vendor' ? '/vendor/login' : '/login')} replace state={{ from: location }} />;
  }
  return children;
}
