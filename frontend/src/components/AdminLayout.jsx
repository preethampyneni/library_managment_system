import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import {
  ActivityIcon,
  BookIcon,
  ClockIcon,
  DashboardIcon,
  HistoryIcon,
  InboxIcon,
  LogoutIcon,
  MenuIcon,
  UsersIcon,
} from './Icons.jsx';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: DashboardIcon, end: true },
  { to: '/admin/books', label: 'Books', icon: BookIcon },
  { to: '/admin/requests', label: 'Requests', icon: InboxIcon },
  { to: '/admin/borrowed', label: 'Borrowed & Overdue', icon: ClockIcon },
  { to: '/admin/students', label: 'Students', icon: UsersIcon },
  { to: '/admin/history', label: 'History', icon: HistoryIcon },
  { to: '/admin/activity', label: 'Activity', icon: ActivityIcon, badge: 'WIP' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="admin-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-mark">
              <BookIcon size={18} />
            </span>
            <span>Library Admin</span>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            ×
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Admin navigation">
          <div className="sidebar-section-label">Workspace</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.badge && <span className="sidebar-pill">{item.badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-link" onClick={handleLogout}>
            <LogoutIcon size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-header">
          <div className="admin-header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open sidebar"
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon />
            </button>
            <span className="admin-header-title">Library Management</span>
          </div>
          <div className="admin-user-pill" title="Signed in administrator">
            <span className="admin-avatar">AD</span>
            <span>{user?.username}</span>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
