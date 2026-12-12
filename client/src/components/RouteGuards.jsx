import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function PageLoader() {
  const { t } = useLanguage();
  return <div className="page-loader">{t('common.loading')}</div>;
}

// Only logged-in users with one of `roles` may see these routes.
// The API checks roles too; this only keeps people out of screens that would fail.
export function RoleRoute({ roles }) {
  const { user, checking } = useAuth();
  const location = useLocation();

  if (checking) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

// Login / sign-up: send logged-in users to their home screen.
export function PublicOnlyRoute() {
  const { user, checking } = useAuth();
  if (checking) return <PageLoader />;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

// "/" goes to the right home screen for each role.
export function HomeRedirect() {
  const { user, checking } = useAuth();
  if (checking) return <PageLoader />;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}
