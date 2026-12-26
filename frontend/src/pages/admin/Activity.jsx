import { Link } from 'react-router-dom';
import { ActivityIcon, ArrowRightIcon, HistoryIcon } from '../../components/Icons.jsx';

export default function Activity() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Activity Logs</h1>
          <p className="page-subtitle">Audit trail for logins, book changes, requests, approvals, rejections, returns, and reviews.</p>
        </div>
      </div>

      <section className="wip-card">
        <div className="wip-icon-wrap" aria-hidden="true">
          <ActivityIcon size={24} />
        </div>

        <span className="badge badge-warning">
          <span className="badge-dot wip-pulse" aria-hidden="true" />
          Work in Progress
        </span>

        <h2 className="wip-title">This section is currently being built</h2>
        <p className="wip-desc">
          Real-time MongoDB activity logging is under active development. In the meantime, you can track all borrowing requests, approvals, rejections, and returns in the History section.
        </p>

        <div className="wip-features">
          <div className="wip-feature-item">
            <span className="wip-check" aria-hidden="true" />
            <span>Login &amp; registration audit trail</span>
          </div>
          <div className="wip-feature-item">
            <span className="wip-check" aria-hidden="true" />
            <span>Book creation, edit, delete &amp; CSV import logs</span>
          </div>
          <div className="wip-feature-item">
            <span className="wip-check" aria-hidden="true" />
            <span>Filtering, sorting &amp; pagination by actor and action</span>
          </div>
        </div>

        <div className="wip-actions">
          <Link to="/admin/history" className="btn btn-primary">
            <HistoryIcon size={15} />
            <span>View Borrowing History</span>
          </Link>
          <Link to="/admin" className="btn btn-secondary">
            <span>Back to Dashboard</span>
            <ArrowRightIcon size={14} />
          </Link>
        </div>
      </section>
    </div>
  );
}
