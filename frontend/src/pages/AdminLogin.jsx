import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  UserIcon,
} from '../components/Icons.jsx';
import { AlertBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminLogin() {
  const { loginAdmin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin(form);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid username or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="admin"
      eyebrow="Staff Console"
      heroTitle="Complete clarity over every loan and copy."
      heroDescription="Approve requests, monitor overdue books, import catalogs via CSV streams, and audit every library event in one place."
      highlights={[
        'Atomic borrow & return inventory updates',
        'CSV bulk import & safe history export',
        'Live activity logs & review moderation',
      ]}
    >
      <div className="auth-form-head">
        <h1 className="auth-title">Admin Sign In</h1>
        <p className="auth-subtitle">Enter your staff username and password to access the console.</p>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="admin-username">Username</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <UserIcon />
            </span>
            <input
              id="admin-username"
              type="text"
              className="input input-with-icon"
              placeholder="Enter admin username"
              autoComplete="username"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="admin-password">Password</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <LockIcon />
            </span>
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              className="input input-with-icon input-with-toggle"
              placeholder="Enter admin password"
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button
              type="button"
              className="input-toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-block auth-submit-btn" disabled={submitting}>
          <span>{submitting ? 'Signing in...' : 'Sign In to Console'}</span>
          {!submitting && <ArrowRightIcon size={15} />}
        </button>
      </form>

      <div className="auth-footer">
        <span>
          Are you a student? <Link to="/login">Go to Student Login</Link>
        </span>
      </div>
    </AuthLayout>
  );
}
