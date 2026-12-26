import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { adminApi } from '../../api/services.js';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/UI.jsx';
import { formatDate } from '../../utils/format.js';

export default function Students() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.students();
      setStudents(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load students.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback({ type: '', message: '' });
    try {
      await adminApi.deleteStudent(deleteTarget.id);
      setFeedback({
        type: 'success',
        message: `Deleted student "${deleteTarget.name}" (${deleteTarget.student_id}) and their borrowing history.`,
      });
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not delete student.'),
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Students</h1>
          <p className="page-subtitle">
            Registered student accounts, loan activity, and account management.
          </p>
        </div>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      {loading ? (
        <LoadingState label="Loading students..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStudents} />
      ) : students.length === 0 ? (
        <EmptyState
          title="No students registered yet"
          description="Students will appear here after signing up."
        />
      ) : (
        <div className="card card-flush">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Student ID</th>
                  <th>Email</th>
                  <th>Active Loans</th>
                  <th>Pending</th>
                  <th>Returned</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="cell-primary">{student.name}</td>
                    <td className="mono">{student.student_id}</td>
                    <td>{student.email}</td>
                    <td>
                      <span
                        className={`badge ${
                          student.active_loan_count > 0 ? 'badge-info' : 'badge-neutral'
                        }`}
                      >
                        <span className="badge-dot" aria-hidden="true" />
                        {student.active_loan_count}
                      </span>
                    </td>
                    <td>{student.pending_request_count}</td>
                    <td>{student.returned_count}</td>
                    <td>{formatDate(student.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setDeleteTarget(student)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Student Data"
        message={
          deleteTarget
            ? deleteTarget.active_loan_count > 0
              ? `"${deleteTarget.name}" (${deleteTarget.student_id}) currently has ${deleteTarget.active_loan_count} active borrowed book(s). Active borrowed books must be returned before deleting this student.`
              : `Are you sure you want to permanently delete "${deleteTarget.name}" (${deleteTarget.student_id}) and all of their borrowing history and reviews? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Student"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
