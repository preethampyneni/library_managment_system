import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { booksApi, requestsApi } from '../../api/services.js';
import { SearchIcon } from '../../components/Icons.jsx';
import {
  AlertBanner,
  AvailabilityBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
} from '../../components/UI.jsx';

export default function BrowseBooks() {
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [available, setAvailable] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [requestingId, setRequestingId] = useState(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await booksApi.list({ search, available, page, limit: 12 });
      setBooks(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load books.'));
    } finally {
      setLoading(false);
    }
  }, [search, available, page]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleRequest = async (book) => {
    setFeedback({ type: '', message: '' });
    setRequestingId(book.id);
    try {
      await requestsApi.create(book.id);
      setFeedback({
        type: 'success',
        message: `Borrow request submitted for "${book.title}". Track it in My Books.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not submit borrow request.'),
      });
    } finally {
      setRequestingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Browse Books</h1>
          <p className="page-subtitle">
            Search by title or author, view reviews, and request up to 3 active loans.
          </p>
        </div>
        <Link to="/my-books" className="btn btn-secondary">
          View My Books
        </Link>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      <form className="toolbar" onSubmit={handleSearchSubmit}>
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

        <select
          className="select"
          aria-label="Filter by availability"
          value={available}
          onChange={(e) => {
            setAvailable(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Books</option>
          <option value="true">Available Only</option>
          <option value="false">Unavailable Only</option>
        </select>

        <button type="submit" className="btn btn-primary">
          Search
        </button>

        {(search || available) && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSearchInput('');
              setSearch('');
              setAvailable('');
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </form>

      {loading ? (
        <LoadingState label="Loading catalog..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBooks} />
      ) : books.length === 0 ? (
        <EmptyState
          title="No books match your search"
          description="Try a different keyword or clear the availability filter."
        />
      ) : (
        <>
          <div className="books-grid">
            {books.map((book) => (
              <article key={book.id} className="book-card">
                <div className="book-card-top">
                  <span className="book-category">{book.category}</span>
                  <AvailabilityBadge available={book.available_copies} total={book.total_copies} />
                </div>

                <div>
                  <Link to={`/books/${book.id}`} className="book-title">
                    {book.title}
                  </Link>
                  <p className="book-author">{book.author}</p>
                </div>

                <p className="book-meta mono">ISBN: {book.isbn}</p>

                <div className="book-card-actions">
                  <Link to={`/books/${book.id}`} className="btn btn-secondary btn-sm">
                    Details & Reviews
                  </Link>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={book.available_copies <= 0 || requestingId === book.id}
                    onClick={() => handleRequest(book)}
                  >
                    {requestingId === book.id
                      ? 'Requesting...'
                      : book.available_copies > 0
                        ? 'Request'
                        : 'Unavailable'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
