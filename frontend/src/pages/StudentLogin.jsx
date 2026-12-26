import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
} from '../components/Icons.jsx';
import { AlertBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function StudentLogin() {
  const { loginStudent } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginStudent(form);
      navigate('/books', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="student"
      eyebrow="Student Portal"
      heroTitle="Every book you need, effortlessly organized."
      heroDescription="Search the catalog in seconds, request copies with one click, track due dates, and share reviews with your peers."
      highlights={[
        'Instant search by title or author',
        'Hold up to 3 active loans at a time',
        'Rate and review books you have read',
      ]}
    >
      <div className="auth-form-head">
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in with your student email to continue.</p>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="student-email">Email Address</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <MailIcon />
            </span>
            <input
              id="student-email"
              type="email"
              className="input input-with-icon"
              placeholder="you@student.edu"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="student-password">Password</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <LockIcon />
            </span>
            <input
              id="student-password"
              type={showPassword ? 'text' : 'password'}
              className="input input-with-icon input-with-toggle"
              placeholder="Enter your password"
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
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          {!submitting && <ArrowRightIcon size={15} />}
        </button>
      </form>

      <div className="auth-footer">
        <span>
          New student? <Link to="/register">Create an account</Link>
        </span>
      </div>
    </AuthLayout>
  );
}
