import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from './LanguageToggle';

// Menu links for each role.
const NAV = {
  student: [
    { to: '/board', key: 'nav.board' },
    { to: '/my-claims', key: 'nav.myClaims' },
  ],
  collector: [
    { to: '/collector', key: 'nav.home' },
    { to: '/log', key: 'nav.logItem' },
  ],
  desk: [
    { to: '/desk', key: 'nav.dashboard', end: true },
    { to: '/desk/register', key: 'nav.register' },
    { to: '/desk/handover', key: 'nav.handover' },
    { to: '/log', key: 'nav.logItem' },
    { to: '/desk/staff', key: 'nav.staff' },
  ],
};

export function Brand() {
  const { t } = useLanguage();
  return (
    <span className="brand">
      <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="7" fill="#0F766E" />
        <circle cx="12.5" cy="12.5" r="5.5" fill="none" stroke="#fff" strokeWidth="2.2" />
        <path d="M16.5 16.5l5 5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      {t('app.short')}
    </span>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Brand />
            <span className="role-badge">{t(`role.${user.role}`)}</span>
          </div>
          <div className="topbar-right">
            <LanguageToggle />
            <button type="button" className="btn btn-ghost btn-sm logout" onClick={logout} aria-label={t('nav.logout')}>
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 4H5a1 1 0 00-1 1v10a1 1 0 001 1h3M13 14l4-4-4-4M17 10H8" />
              </svg>
              <span className="logout-text">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV[user.role].map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={`container container-${user.role}`}>
        <Outlet />
      </main>
    </div>
  );
}
