import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api/client.js';
import { adminApi } from '../../api/services.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/UI.jsx';
import { formatDate } from '../../utils/format.js';

export default function Students() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Students</h1>
          <p className="page-subtitle">Registered student accounts and their active loan counts.</p>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading students..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStudents} />
      ) : students.length === 0 ? (
        <EmptyState title="No students registered yet" description="Students will appear here after signing up." />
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
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="cell-primary">{student.name}</td>
                    <td className="mono">{student.student_id}</td>
                    <td>{student.email}</td>
                    <td>
                      <span className={`badge ${student.active_loan_count > 0 ? 'badge-info' : 'badge-neutral'}`}>
                        {student.active_loan_count}
                      </span>
                    </td>
                    <td>{student.pending_request_count}</td>
                    <td>{student.returned_count}</td>
                    <td>{formatDate(student.created_at)}</td>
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
