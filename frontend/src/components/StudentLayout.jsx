import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BookIcon, LogoutIcon, MenuIcon } from './Icons.jsx';

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div>
      <header className={`student-nav ${menuOpen ? 'open' : ''}`}>
        <div className="student-nav-inner">
          <Link to="/books" className="nav-brand" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark">
              <BookIcon size={17} />
            </span>
            <span>Library</span>
          </Link>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <MenuIcon />
          </button>

          <nav className="nav-links" aria-label="Student navigation">
            <NavLink to="/books" className="nav-link" onClick={() => setMenuOpen(false)}>
              Browse Books
            </NavLink>
            <NavLink to="/my-books" className="nav-link" onClick={() => setMenuOpen(false)}>
              My Books
            </NavLink>
          </nav>

          <div className="nav-user">
            <span className="user-chip" title={user?.email}>
              {user?.name} ({user?.student_id})
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogoutIcon size={15} />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
