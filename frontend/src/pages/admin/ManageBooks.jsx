import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { adminApi, booksApi } from '../../api/services.js';
import { SearchIcon } from '../../components/Icons.jsx';
import {
  AlertBanner,
  AvailabilityBadge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Pagination,
} from '../../components/UI.jsx';

const EMPTY_FORM = {
  title: '',
  author: '',
  isbn: '',
  category: '',
  total_copies: 1,
};

export default function ManageBooks() {
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await booksApi.list({ search, page, limit: 10 });
      setBooks(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load books.'));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const openAddModal = () => {
    setEditingBook(null);
    setForm(EMPTY_FORM);
    setBookModalOpen(true);
  };

  const openEditModal = (book) => {
    setEditingBook(book);
    setForm({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      category: book.category,
      total_copies: book.total_copies,
    });
    setBookModalOpen(true);
  };

  const handleSaveBook = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', message: '' });
    const payload = {
      ...form,
      total_copies: Number(form.total_copies),
    };
    try {
      if (editingBook) {
        await booksApi.update(editingBook.id, payload);
        setFeedback({ type: 'success', message: `Updated "${payload.title}".` });
      } else {
        await booksApi.create(payload);
        setFeedback({ type: 'success', message: `Added "${payload.title}" to the catalog.` });
      }
      setBookModalOpen(false);
      await loadBooks();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Could not save book.') });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback({ type: '', message: '' });
    try {
      const res = await booksApi.remove(deleteTarget.id);
      const extra =
        res.rejectedPendingRequests > 0
          ? ` (${res.rejectedPendingRequests} pending request${
              res.rejectedPendingRequests > 1 ? 's' : ''
            } rejected.)`
          : '';
      setFeedback({ type: 'success', message: `Deleted "${deleteTarget.title}".${extra}` });
      setDeleteTarget(null);
      await loadBooks();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Could not delete book.') });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleImportCsv = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setImporting(true);
    setImportReport(null);
    setFeedback({ type: '', message: '' });
    try {
      const report = await booksApi.importCsv(csvFile);
      setImportReport(report);
      setFeedback({
        type: 'success',
        message: `CSV import finished: ${report.importedCount} imported, ${report.rejectedCount} rejected.`,
      });
      await loadBooks();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'CSV import failed.') });
    } finally {
      setImporting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setFeedback({ type: '', message: '' });
    try {
      await adminApi.downloadHistoryCsv();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Failed to export CSV.') });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Manage Books</h1>
          <p className="page-subtitle">Add, edit, search, soft-delete, and bulk-import catalog titles.</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setCsvFile(null);
              setImportReport(null);
              setImportOpen(true);
            }}
          >
            Import CSV
          </button>
          <button type="button" className="btn btn-secondary" disabled={exporting} onClick={handleExportCsv}>
            {exporting ? 'Exporting...' : 'Export History CSV'}
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            + Add Book
          </button>
        </div>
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
          setPage(1);
          setSearch(searchInput.trim());
        }}
      >
        <div className="search-box">
          <SearchIcon />
          <input
            type="text"
            className="input"
            placeholder="Search by title or author..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
        {search && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </form>

      {loading ? (
        <LoadingState label="Loading books..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBooks} />
      ) : books.length === 0 ? (
        <EmptyState
          title="No books found"
          description="Try a different search or add a new book to the library."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
              + Add Book
            </button>
          }
        />
      ) : (
        <>
          <div className="card card-flush">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title & Author</th>
                    <th>ISBN</th>
                    <th>Category</th>
                    <th>Availability</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {books.map((book) => (
                    <tr key={book.id}>
                      <td>
                        <Link to={`/books/${book.id}`} className="cell-primary">
                          {book.title}
                        </Link>
                        <div className="cell-secondary">{book.author}</div>
                      </td>
                      <td className="mono">{book.isbn}</td>
                      <td>{book.category}</td>
                      <td>
                        <AvailabilityBadge available={book.available_copies} total={book.total_copies} />
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEditModal(book)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setDeleteTarget(book)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      {/* Add / Edit Book Modal */}
      <Modal
        open={bookModalOpen}
        title={editingBook ? 'Edit Book' : 'Add New Book'}
        onClose={() => setBookModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setBookModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="book-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingBook ? 'Save Changes' : 'Add Book'}
            </button>
          </>
        }
      >
        <form id="book-form" className="form-grid" onSubmit={handleSaveBook}>
          <div className="field">
            <label htmlFor="book-title">Title</label>
            <input
              id="book-title"
              type="text"
              className="input"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="book-author">Author</label>
            <input
              id="book-author"
              type="text"
              className="input"
              required
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="book-isbn">ISBN</label>
              <input
                id="book-isbn"
                type="text"
                className="input"
                required
                minLength={5}
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="book-total">Total Copies</label>
              <input
                id="book-total"
                type="number"
                className="input"
                required
                min={0}
                max={10000}
                value={form.total_copies}
                onChange={(e) => setForm({ ...form, total_copies: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="book-category">Category</label>
            <input
              id="book-category"
              type="text"
              className="input"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </div>

          {editingBook && (
            <p className="cell-secondary">
              Currently borrowed: {editingBook.total_copies - editingBook.available_copies}. Adjusting total
              copies changes available copies by the same amount.
            </p>
          )}
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        title="Import Books from CSV"
        onClose={() => setImportOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setImportOpen(false)}>
              Close
            </button>
            <button
              type="submit"
              form="csv-import-form"
              className="btn btn-primary"
              disabled={!csvFile || importing}
            >
              {importing ? 'Importing...' : 'Upload & Import'}
            </button>
          </>
        }
      >
        <form id="csv-import-form" className="form-grid" onSubmit={handleImportCsv}>
          <p className="cell-secondary">
            Upload a <span className="mono">.csv</span> file (max 2 MB) with columns:{' '}
            <span className="mono">title,author,isbn,category,total_copies</span>
          </p>

          <div className="field">
            <label htmlFor="csv-file">CSV File</label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              className="input"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            />
          </div>
        </form>

        {importReport && (
          <div className="import-report">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className="badge badge-success">Imported: {importReport.importedCount}</span>
              <span className="badge badge-danger">Rejected: {importReport.rejectedCount}</span>
            </div>

            {importReport.rejectedRows?.length > 0 && (
              <div>
                <p style={{ fontSize: '0.86rem', fontWeight: 600, marginBottom: 6 }}>Rejected Rows:</p>
                <div className="rejected-list">
                  {importReport.rejectedRows.map((row) => (
                    <div key={`${row.row}-${row.reason}`} className="rejected-item">
                      <strong>Row {row.row}:</strong> {row.reason}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Book"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This performs a soft delete to keep borrowing history, and rejects any pending requests for this book.`
            : ''
        }
        confirmLabel="Delete Book"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
