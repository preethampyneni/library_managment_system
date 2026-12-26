import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { requestsApi } from '../../api/services.js';
import {
  AlertBanner,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function MyBooks() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [returningId, setReturningId] = useState(null);

  const loadMyBooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await requestsApi.my();
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your borrowing history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyBooks();
  }, [loadMyBooks]);

  const handleReturn = async (reqItem) => {
    setFeedback({ type: '', message: '' });
    setReturningId(reqItem.id);
    try {
      await requestsApi.returnBook(reqItem.id);
      setFeedback({
        type: 'success',
        message: `Returned "${reqItem.book_title}". Thank you!`,
      });
      await loadMyBooks();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not return book.'),
      });
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Books & Requests</h1>
          <p className="page-subtitle">
            View active loans, due dates, overdue alerts, and past returns in your local time.
          </p>
        </div>
        <Link to="/books" className="btn btn-primary">
          Browse Catalog
        </Link>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      {loading ? (
        <LoadingState label="Loading your books..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadMyBooks} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No borrow history yet"
          description="Browse the catalog and request a book to get started."
          action={
            <Link to="/books" className="btn btn-primary btn-sm">
              Browse Books
            </Link>
          }
        />
      ) : (
        <div className="card card-flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Status</th>
                  <th>Requested</th>
                  <th>Borrowed</th>
                  <th>Due Date</th>
                  <th>Returned</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className={item.is_overdue ? 'row-overdue' : ''}>
                    <td>
                      <Link to={`/books/${item.book_id}`} className="cell-primary">
                        {item.book_title}
                      </Link>
                      <div className="cell-secondary">{item.book_author}</div>
                    </td>
                    <td>
                      <StatusBadge status={item.status} isOverdue={item.is_overdue} />
                    </td>
                    <td>{formatDateTime(item.requested_at)}</td>
                    <td>{formatDateTime(item.borrowed_at)}</td>
                    <td>
                      {formatDateTime(item.due_date)}
                      {item.is_overdue && (
                        <div style={{ color: 'var(--danger)', fontSize: '0.76rem', fontWeight: 700 }}>
                          Past due date
                        </div>
                      )}
                    </td>
                    <td>{formatDateTime(item.returned_at)}</td>
                    <td>
                      {item.status === 'approved' ? (
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={returningId === item.id}
                          onClick={() => handleReturn(item)}
                        >
                          {returningId === item.id ? 'Returning...' : 'Return Book'}
                        </button>
                      ) : (
                        <span className="cell-secondary">—</span>
                      )}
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
