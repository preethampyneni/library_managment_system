import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { adminApi, requestsApi } from '../../api/services.js';
import { SearchIcon } from '../../components/Icons.jsx';
import {
  AlertBanner,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../../components/UI.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function History() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await requestsApi.listAll({ status, search });
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load borrowing history.'));
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleExport = async () => {
    setExporting(true);
    setFeedback({ type: '', message: '' });
    try {
      await adminApi.downloadHistoryCsv();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'CSV export failed.') });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Borrowing History</h1>
          <p className="page-subtitle">All requests and loans across the library, filterable and exportable.</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={exporting} onClick={handleExport}>
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(searchInput.trim());
        }}
      >
        <div className="search-box">
          <SearchIcon />
          <input
            type="text"
            className="input"
            placeholder="Search by student or book..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <select
          className="select"
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="returned">Returned</option>
          <option value="rejected">Rejected</option>
        </select>

        <button type="submit" className="btn btn-primary">
          Search
        </button>

        {(search || status) && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setStatus('');
            }}
          >
            Clear
          </button>
        )}
      </form>

      {loading ? (
        <LoadingState label="Loading history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : items.length === 0 ? (
        <EmptyState title="No records match your filters" description="Try adjusting the status or search query." />
      ) : (
        <div className="card card-flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Book</th>
                  <th>Status</th>
                  <th>Requested</th>
                  <th>Borrowed</th>
                  <th>Due</th>
                  <th>Returned</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className={item.is_overdue ? 'row-overdue' : ''}>
                    <td>
                      <div className="cell-primary">{item.student_name}</div>
                      <div className="cell-secondary">{item.student_code}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{item.book_title}</div>
                      <div className="cell-secondary">{item.book_author}</div>
                    </td>
                    <td>
                      <StatusBadge status={item.status} isOverdue={item.is_overdue} />
                    </td>
                    <td>{formatDateTime(item.requested_at)}</td>
                    <td>{formatDateTime(item.borrowed_at)}</td>
                    <td>{formatDateTime(item.due_date)}</td>
                    <td>{formatDateTime(item.returned_at)}</td>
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
