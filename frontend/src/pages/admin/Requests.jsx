import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { requestsApi } from '../../api/services.js';
import {
  AlertBanner,
  AvailabilityBadge,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function Requests() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [busyId, setBusyId] = useState(null);

  const loadPending = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await requestsApi.listAll({ status: 'pending' });
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load pending requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  const handleAction = async (item, action) => {
    setBusyId(`${item.id}-${action}`);
    setFeedback({ type: '', message: '' });
    try {
      if (action === 'approve') {
        await requestsApi.approve(item.id);
        setFeedback({
          type: 'success',
          message: `Approved "${item.book_title}" for ${item.student_name}. Due in 14 days.`,
        });
      } else {
        await requestsApi.reject(item.id);
        setFeedback({
          type: 'success',
          message: `Rejected request for "${item.book_title}" from ${item.student_name}.`,
        });
      }
      await loadPending();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, `Failed to ${action} request.`) });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pending Borrow Requests</h1>
          <p className="page-subtitle">Approve requests to start a 14-day loan, or reject them.</p>
        </div>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      {loading ? (
        <LoadingState label="Loading pending requests..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadPending} />
      ) : items.length === 0 ? (
        <EmptyState
          title="All caught up!"
          description="There are no pending student borrow requests waiting for review."
        />
      ) : (
        <div className="card card-flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book</th>
                  <th>Availability</th>
                  <th>Requested At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="cell-primary">{item.student_name}</div>
                      <div className="cell-secondary">{item.student_code} · {item.student_email}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{item.book_title}</div>
                      <div className="cell-secondary">{item.book_author}</div>
                    </td>
                    <td>
                      <AvailabilityBadge available={item.available_copies} total={item.total_copies} />
                    </td>
                    <td>{formatDateTime(item.requested_at)}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={busyId !== null}
                          onClick={() => handleAction(item, 'approve')}
                        >
                          {busyId === `${item.id}-approve` ? 'Approving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          disabled={busyId !== null}
                          onClick={() => handleAction(item, 'reject')}
                        >
                          {busyId === `${item.id}-reject` ? 'Rejecting...' : 'Reject'}
                        </button>
                      </div>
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
