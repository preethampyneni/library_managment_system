import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { adminApi } from '../../api/services.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.stats();
      setStats(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard stats.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) return <LoadingState label="Loading dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={loadStats} />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Real-time snapshot of inventory, students, loans, and overdue items.</p>
        </div>
        <div className="header-actions">
          <Link to="/admin/requests" className="btn btn-primary">
            Review Requests ({stats.pending_requests})
          </Link>
        </div>
      </div>

      <div className="stats-group">
        <div className="stats-row-4">
          <div className="stat-card">
            <div className="stat-label">Book Titles</div>
            <div className="stat-value">{stats.total_titles}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Copies</div>
            <div className="stat-value">{stats.total_copies}</div>
          </div>
          <div className="stat-card stat-card-success">
            <div className="stat-label">Available Copies</div>
            <div className="stat-value">{stats.available_copies}</div>
          </div>
          <div className="stat-card stat-card-accent">
            <div className="stat-label">Borrowed Copies</div>
            <div className="stat-value">{stats.borrowed_copies}</div>
          </div>
        </div>

        <div className="stats-row-3">
          <div className="stat-card">
            <div className="stat-label">Registered Students</div>
            <div className="stat-value">{stats.registered_students}</div>
          </div>
          <div className="stat-card stat-card-warning">
            <div className="stat-label">Pending Requests</div>
            <div className="stat-value">{stats.pending_requests}</div>
          </div>
          <div className="stat-card stat-card-danger">
            <div className="stat-label">Overdue Books</div>
            <div className="stat-value">{stats.overdue_books}</div>
          </div>
        </div>
      </div>

      <section className="card card-flush">
        <div className="card-header-bar">
          <div>
            <h2 className="section-title">Overdue Books</h2>
            <p className="cell-secondary">Calculated dynamically from approved loans past their due date.</p>
          </div>
          <Link to="/admin/borrowed" className="btn btn-secondary btn-sm">
            View All Borrowed
          </Link>
        </div>

        {stats.overdue_items.length === 0 ? (
          <EmptyState
            title="No overdue books"
            description="All active student loans are currently within their 14-day due date."
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book</th>
                  <th>Borrowed At</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {stats.overdue_items.map((item) => (
                  <tr key={item.id} className="row-overdue">
                    <td>
                      <div className="cell-primary">{item.student_name}</div>
                      <div className="cell-secondary">{item.student_code} · {item.student_email}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{item.book_title}</div>
                      <div className="cell-secondary">{item.book_author}</div>
                    </td>
                    <td>{formatDateTime(item.borrowed_at)}</td>
                    <td style={{ color: 'var(--danger)', fontWeight: 700 }}>
                      {formatDateTime(item.due_date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
