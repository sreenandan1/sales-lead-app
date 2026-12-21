import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import LiveClock from './LiveClock.jsx';
import {
  ActivityIcon,
  CalendarIcon,
  CloseIcon,
  FollowUpIcon,
  LeadsIcon,
  LogoutIcon,
  MenuIcon,
  OverviewIcon,
  PlusIcon,
  SidebarIcon,
  TodayIcon,
  UsersIcon,
} from './Icons.jsx';

const NAV = {
  salesman: [
    ['/dashboard', 'Today', TodayIcon],
    ['/follow-ups', 'Follow-ups', FollowUpIcon],
    ['/calendar', 'Calendar', CalendarIcon],
    ['/leads', 'My leads', LeadsIcon],
    ['/leads/new', 'Add lead', PlusIcon],
  ],
  admin: [
    ['/admin', 'Overview', OverviewIcon],
    ['/admin/follow-ups', 'Follow-ups', FollowUpIcon],
    ['/admin/leads', 'All leads', LeadsIcon],
    ['/admin/salesmen', 'Salesmen', UsersIcon],
    ['/admin/activity', 'Activity', ActivityIcon],
  ],
};

function getPageTitle(pathname, role) {
  const items = NAV[role] || [];
  const exact = items.find(([to]) => to === pathname);
  if (exact) return exact[1];
  if (role === 'admin' && pathname === '/admin/profile') return 'Profile';
  if (pathname.endsWith('/edit')) return 'Edit lead';
  if (pathname.startsWith('/leads/') || pathname.startsWith('/admin/leads/')) return 'Lead details';
  return role === 'admin' ? 'Admin' : 'LeadDesk';
}

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export default function Layout({ role }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [desktopOpen, setDesktopOpen] = useState(() => localStorage.getItem('sidebar_open') !== '0');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 960px)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 960px)');
    const onChange = (e) => {
      setIsMobile(e.matches);
      if (!e.matches) setMobileOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) {
      setMobileOpen((v) => !v);
    } else {
      setDesktopOpen((v) => {
        const next = !v;
        localStorage.setItem('sidebar_open', next ? '1' : '0');
        return next;
      });
    }
  };

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const pageTitle = getPageTitle(pathname, role);

  return (
    <div className={`shell${desktopOpen ? '' : ' side-hidden'}${mobileOpen ? ' drawer-open' : ''}`}>
      <div
        className={`backdrop${mobileOpen ? ' show' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden={!mobileOpen}
      />

      <aside className={`side${mobileOpen ? ' open' : ''}`} aria-label="Primary navigation">
        <div className="brand-row">
          <div className="brand brand-mark">
            <img src={`${import.meta.env.BASE_URL}ofero-logo-light.png`} alt="Ofero Digital Solutions" />
          </div>
          <button
            type="button"
            className="side-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <CloseIcon />
          </button>
        </div>

        <nav>
          {NAV[role].map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin' || to === '/dashboard'}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <Icon className="nav-ic" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="side-foot">
          {role === 'admin' ? (
            <NavLink
              to="/admin/profile"
              className={({ isActive }) => `who-card who-card-link${isActive ? ' active' : ''}`}
              title="Open Super Admin profile"
            >
              <span className="avatar" aria-hidden="true">{getInitials(user.name)}</span>
              <div className="who">
                <strong>{user.name}</strong>
                <small>Super Admin</small>
              </div>
              <span className="who-chevron" aria-hidden="true">›</span>
            </NavLink>
          ) : (
            <div className="who-card">
              <span className="avatar" aria-hidden="true">{getInitials(user.name)}</span>
              <div className="who">
                <strong>{user.name}</strong>
                <small>Salesman</small>
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn ghost-light"
            onClick={() => {
              logout();
              nav('/login');
            }}
          >
            <LogoutIcon />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <div className="top-left">
            <button
              type="button"
              className="menu-btn"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar menu"
              aria-expanded={isMobile ? mobileOpen : desktopOpen}
              title={isMobile ? 'Open menu' : desktopOpen ? 'Hide menu' : 'Show menu'}
            >
              <MenuIcon className="ic-mobile" />
              <SidebarIcon className="ic-desktop" />
            </button>
            <div className="top-title">
              <span className="top-brand-dot" aria-hidden="true" />
              <span>{pageTitle}</span>
            </div>
          </div>
          <LiveClock />
        </header>

        <div className="content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
