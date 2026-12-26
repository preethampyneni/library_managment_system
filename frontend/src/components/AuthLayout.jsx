import { Link } from 'react-router-dom';
import { BookIcon, CheckCircleIcon, ShieldIcon } from './Icons.jsx';

export default function AuthLayout({
  mode = 'student',
  eyebrow,
  heroTitle,
  heroDescription,
  highlights = [],
  children,
}) {
  const isAdmin = mode === 'admin';

  return (
    <div className="auth-split">
      {/* Left Architectural Visual Panel */}
      <aside className={`auth-hero ${isAdmin ? 'auth-hero-admin' : ''}`}>
        <div className="auth-hero-grid" aria-hidden="true" />
        <div className="auth-hero-glow auth-hero-glow-1" aria-hidden="true" />
        <div className="auth-hero-glow auth-hero-glow-2" aria-hidden="true" />

        <div className="auth-hero-inner">
          <div className="auth-hero-brand">
            <span className="auth-hero-mark">
              <BookIcon size={17} />
            </span>
            <span className="auth-hero-brand-name">Library</span>
            <span className="auth-hero-badge">
              {isAdmin ? <ShieldIcon size={12} /> : null}
              {eyebrow}
            </span>
          </div>

          <div className="auth-hero-body">
            <h2 className="auth-hero-title">{heroTitle}</h2>
            <p className="auth-hero-desc">{heroDescription}</p>

            {/* Minimalist abstract geometric bookshelf artwork */}
            <div className="shelf-art" aria-hidden="true">
              <div className="shelf-glass">
                <div className="shelf-row">
                  <span className="spine spine-1" />
                  <span className="spine spine-2" />
                  <span className="spine spine-3" />
                  <span className="spine spine-4 spine-accent" />
                  <span className="spine spine-5" />
                  <span className="spine spine-6" />
                  <span className="spine spine-7 spine-lean" />
                </div>
                <div className="shelf-plank" />
                <div className="shelf-row shelf-row-bottom">
                  <span className="spine spine-b1" />
                  <span className="spine spine-b2 spine-glow" />
                  <span className="spine spine-b3" />
                  <span className="spine spine-b4" />
                  <span className="spine spine-b5" />
                  <span className="spine spine-b6" />
                </div>
                <div className="shelf-plank" />
              </div>

              <div className="shelf-float shelf-float-top">
                <span className="float-dot" />
                <span>{isAdmin ? 'Audit logs & CSV streams' : '14-day borrowing window'}</span>
              </div>

              <div className="shelf-float shelf-float-bottom">
                <CheckCircleIcon size={14} />
                <span>{isAdmin ? 'Transactional inventory' : 'Real-time availability'}</span>
              </div>
            </div>

            {highlights.length > 0 && (
              <ul className="auth-hero-list">
                {highlights.map((item) => (
                  <li key={item}>
                    <CheckCircleIcon size={15} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="auth-hero-foot">
            <span>Modern catalog, borrowing, and review workspace.</span>
          </div>
        </div>
      </aside>

      {/* Right Clean Form Panel */}
      <main className="auth-panel">
        <div className="auth-panel-top">
          <div className="role-switcher" role="navigation" aria-label="Switch login portal">
            <Link
              to="/login"
              className={`role-switcher-item ${!isAdmin ? 'active' : ''}`}
            >
              Student
            </Link>
            <Link
              to="/admin/login"
              className={`role-switcher-item ${isAdmin ? 'active' : ''}`}
            >
              Admin
            </Link>
          </div>
        </div>

        <div className="auth-panel-content">
          <div className="auth-form-shell">{children}</div>
        </div>
      </main>
    </div>
  );
}
