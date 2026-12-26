import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { requestsApi } from '../../api/services.js';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function BorrowedOverdue() {
  const [items, setItems] = useState([]);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBorrowed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { status: 'approved' };
      if (overdueOnly) params.overdue = 'true';
      const data = await requestsApi.listAll(params);
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load borrowed books.'));
    } finally {
      setLoading(false);
    }
  }, [overdueOnly]);

  useEffect(() => {
    loadBorrowed();
  }, [loadBorrowed]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Borrowed & Overdue</h1>
          <p className="page-subtitle">Active approved loans. Overdue rows are highlighted automatically.</p>
        </div>
        <div className="header-actions">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
            />
            Overdue only
          </label>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading active loans..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBorrowed} />
      ) : items.length === 0 ? (
        <EmptyState
          title={overdueOnly ? 'No overdue loans' : 'No active borrowed books'}
          description={
            overdueOnly
              ? 'Great news — no students are currently past their due date.'
              : 'Approved borrow requests will appear here until returned.'
          }
        />
      ) : (
        <div className="card card-flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book</th>
                  <th>Borrow Date</th>
                  <th>Due Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className={item.is_overdue ? 'row-overdue' : ''}>
                    <td>
                      <div className="cell-primary">{item.student_name}</div>
                      <div className="cell-secondary">{item.student_code} · {item.student_email}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{item.book_title}</div>
                      <div className="cell-secondary">{item.book_author}</div>
                    </td>
                    <td>{formatDateTime(item.borrowed_at)}</td>
                    <td style={item.is_overdue ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>
                      {formatDateTime(item.due_date)}
                    </td>
                    <td>
                      <StatusBadge status={item.status} isOverdue={item.is_overdue} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
