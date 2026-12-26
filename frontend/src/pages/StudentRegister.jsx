import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  IdCardIcon,
  LockIcon,
  MailIcon,
  UserIcon,
} from '../components/Icons.jsx';
import { AlertBanner } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function StudentRegister() {
  const { registerStudent } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    student_id: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerStudent(form);
      navigate('/books', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="student"
      eyebrow="Student Signup"
      heroTitle="Start borrowing in less than a minute."
      heroDescription="Create your student library account to browse the full catalog, track active loans, and contribute book reviews."
      highlights={[
        'Automatic due-date reminders in local time',
        'One-click returns from your account',
        'Community ratings on every title',
      ]}
    >
      <div className="auth-form-head">
        <h1 className="auth-title">Create account</h1>
        <p className="auth-subtitle">Enter your student details to get started.</p>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="reg-name">Full Name</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <UserIcon />
            </span>
            <input
              id="reg-name"
              type="text"
              className="input input-with-icon"
              placeholder="e.g. Rohan Mehta"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="reg-student-id">Student ID</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <IdCardIcon />
            </span>
            <input
              id="reg-student-id"
              type="text"
              className="input input-with-icon"
              placeholder="e.g. STU-2026-010"
              required
              minLength={2}
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="reg-email">Email Address</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <MailIcon />
            </span>
            <input
              id="reg-email"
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
          <label htmlFor="reg-password">Password</label>
          <div className="input-icon-wrap">
            <span className="input-icon-left" aria-hidden="true">
              <LockIcon />
            </span>
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              className="input input-with-icon input-with-toggle"
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              required
              minLength={6}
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
          <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
          {!submitting && <ArrowRightIcon size={15} />}
        </button>
      </form>

      <div className="auth-footer">
        <span>
          Already registered? <Link to="/login">Sign in</Link>
        </span>
      </div>
    </AuthLayout>
  );
}
