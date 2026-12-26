import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getErrorMessage } from '../../api/client.js';
import { booksApi, requestsApi, reviewsApi } from '../../api/services.js';
import {
  AlertBanner,
  AvailabilityBadge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  StarDisplay,
  StarInput,
} from '../../components/UI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDateTime } from '../../utils/format.js';

export default function BookDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [book, setBook] = useState(null);
  const [bookLoading, setBookLoading] = useState(true);
  const [bookError, setBookError] = useState('');

  const [reviewsData, setReviewsData] = useState({
    items: [],
    averageRating: 0,
    totalReviews: 0,
    pagination: null,
  });
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt:desc');
  const [reviewPage, setReviewPage] = useState(1);

  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [requesting, setRequesting] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBook = useCallback(async () => {
    setBookLoading(true);
    setBookError('');
    try {
      const data = await booksApi.get(id);
      setBook(data);
    } catch (err) {
      setBookError(getErrorMessage(err, 'Failed to load book details.'));
    } finally {
      setBookLoading(false);
    }
  }, [id]);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    setReviewsError('');
    const [sort, order] = sortBy.split(':');
    try {
      const params = { sort, order, page: reviewPage, limit: 10 };
      if (ratingFilter) params.rating = ratingFilter;
      const data = await reviewsApi.list(id, params);
      setReviewsData(data);
    } catch (err) {
      setReviewsError(getErrorMessage(err, 'Reviews are currently unavailable.'));
    } finally {
      setReviewsLoading(false);
    }
  }, [id, ratingFilter, sortBy, reviewPage]);

  useEffect(() => {
    loadBook();
  }, [loadBook]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleRequestBook = async () => {
    if (!book) return;
    setFeedback({ type: '', message: '' });
    setRequesting(true);
    try {
      await requestsApi.create(book.id);
      setFeedback({ type: 'success', message: `Borrow request created for "${book.title}".` });
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Could not request book.') });
    } finally {
      setRequesting(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    setSubmittingReview(true);
    try {
      if (editingReviewId) {
        await reviewsApi.update(editingReviewId, reviewForm);
        setFeedback({ type: 'success', message: 'Your review has been updated.' });
      } else {
        await reviewsApi.create(id, reviewForm);
        setFeedback({ type: 'success', message: 'Thank you! Your review has been published.' });
      }
      setEditingReviewId(null);
      setReviewForm({ rating: 5, comment: '' });
      setReviewPage(1);
      await loadReviews();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Could not save your review.') });
    } finally {
      setSubmittingReview(false);
    }
  };

  const startEdit = (review) => {
    setEditingReviewId(review.id);
    setReviewForm({ rating: review.rating, comment: review.comment });
    window.scrollTo({ top: document.body.scrollHeight / 3, behavior: 'smooth' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback({ type: '', message: '' });
    try {
      await reviewsApi.remove(deleteTarget.id);
      setFeedback({ type: 'success', message: 'Review deleted.' });
      if (editingReviewId === deleteTarget.id) {
        setEditingReviewId(null);
        setReviewForm({ rating: 5, comment: '' });
      }
      setDeleteTarget(null);
      await loadReviews();
    } catch (err) {
      setFeedback({ type: 'error', message: getErrorMessage(err, 'Could not delete review.') });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const myExistingReview =
    user?.role === 'student' ? reviewsData.items.find((r) => r.userId === user.id) : null;

  if (bookLoading) return <LoadingState label="Loading book details..." />;
  if (bookError) return <ErrorState message={bookError} onRetry={loadBook} />;
  if (!book) return <EmptyState title="Book not found" />;

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to={user?.role === 'admin' ? '/admin/books' : '/books'} className="btn btn-ghost btn-sm">
          ← Back to {user?.role === 'admin' ? 'Manage Books' : 'Catalog'}
        </Link>
      </div>

      <AlertBanner
        type={feedback.type}
        message={feedback.message}
        onClose={() => setFeedback({ type: '', message: '' })}
      />

      <div className="details-grid">
        <div className="card">
          <div className="book-card-top" style={{ marginBottom: 8 }}>
            <span className="book-category">{book.category}</span>
            <AvailabilityBadge available={book.available_copies} total={book.total_copies} />
          </div>
          <h1 className="page-title">{book.title}</h1>
          <p className="page-subtitle" style={{ fontSize: '1rem', marginBottom: 16 }}>
            by {book.author}
          </p>

          <div className="info-list">
            <div className="info-item">
              <span className="info-label">ISBN</span>
              <span className="info-value mono">{book.isbn}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Category</span>
              <span className="info-value">{book.category}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Available / Total Copies</span>
              <span className="info-value">
                {book.available_copies} / {book.total_copies}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">Average Rating</span>
              <span className="info-value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <StarDisplay rating={reviewsData.averageRating} />
                <span>
                  {reviewsData.totalReviews > 0
                    ? `${reviewsData.averageRating.toFixed(1)} (${reviewsData.totalReviews} ${
                        reviewsData.totalReviews === 1 ? 'review' : 'reviews'
                      })`
                    : 'No reviews yet'}
                </span>
              </span>
            </div>
          </div>

          {user?.role === 'student' && (
            <div style={{ marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={book.available_copies <= 0 || requesting}
                onClick={handleRequestBook}
              >
                {requesting
                  ? 'Submitting Request...'
                  : book.available_copies > 0
                    ? 'Request This Book'
                    : 'Currently Unavailable'}
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="section-title" style={{ marginBottom: 10 }}>
            {editingReviewId ? 'Edit Your Review' : 'Write a Review'}
          </h2>

          {user?.role === 'student' ? (
            myExistingReview && !editingReviewId ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                  You have already reviewed this book. You can edit or delete your review below.
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => startEdit(myExistingReview)}
                  >
                    Edit My Review
                  </button>
                </div>
              </div>
            ) : (
              <form className="form-grid" onSubmit={handleReviewSubmit}>
                <div className="field">
                  <label>Rating</label>
                  <StarInput
                    value={reviewForm.rating}
                    onChange={(rating) => setReviewForm((prev) => ({ ...prev, rating }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="review-comment">Comment</label>
                  <textarea
                    id="review-comment"
                    className="textarea"
                    placeholder="Share what you liked or learned from this book..."
                    required
                    minLength={2}
                    maxLength={1000}
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                    {submittingReview
                      ? 'Saving...'
                      : editingReviewId
                        ? 'Update Review'
                        : 'Post Review'}
                  </button>
                  {editingReviewId && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setEditingReviewId(null);
                        setReviewForm({ rating: 5, comment: '' });
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )
          ) : (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Administrators can moderate and remove inappropriate student reviews in the list below.
            </p>
          )}
        </div>
      </div>

      <section className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">Reader Reviews</h2>
            <p className="cell-secondary">
              {reviewsData.totalReviews} review{reviewsData.totalReviews === 1 ? '' : 's'} · Average{' '}
              {reviewsData.totalReviews > 0 ? `${reviewsData.averageRating.toFixed(1)} / 5` : '—'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <select
              className="select"
              style={{ width: 'auto' }}
              aria-label="Filter by rating"
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setReviewPage(1);
              }}
            >
              <option value="">All Ratings</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={String(r)}>
                  {r} Star{r > 1 ? 's' : ''}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 'auto' }}
              aria-label="Sort reviews"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setReviewPage(1);
              }}
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="rating:desc">Highest Rated</option>
              <option value="rating:asc">Lowest Rated</option>
            </select>
          </div>
        </div>

        {reviewsLoading ? (
          <LoadingState label="Loading reviews..." />
        ) : reviewsError ? (
          <ErrorState message={reviewsError} onRetry={loadReviews} />
        ) : reviewsData.items.length === 0 ? (
          <EmptyState
            title="No reviews yet"
            description="Be the first student to share feedback on this book."
          />
        ) : (
          <>
            <div style={{ display: 'grid', gap: 12 }}>
              {reviewsData.items.map((review) => {
                const isOwner = user?.role === 'student' && review.userId === user.id;
                const canDelete = isOwner || user?.role === 'admin';
                return (
                  <article key={review.id} className="review-card">
                    <div className="review-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <strong>{review.userName}</strong>
                        <StarDisplay rating={review.rating} />
                        <span className="cell-secondary">{formatDateTime(review.createdAt)}</span>
                      </div>

                      <div className="table-actions">
                        {isOwner && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEdit(review)}
                          >
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setDeleteTarget(review)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="review-comment">{review.comment}</p>
                  </article>
                );
              })}
            </div>

            <Pagination pagination={reviewsData.pagination} onPageChange={setReviewPage} />
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Review"
        message="Are you sure you want to permanently delete this review?"
        confirmLabel="Delete Review"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
