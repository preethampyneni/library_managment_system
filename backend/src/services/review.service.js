import { ObjectId } from 'mongodb';
import { getReviewsCollection } from '../db/mongo.js';
import { AppError } from '../utils/AppError.js';
import { getBookById } from './book.service.js';
import { recordActivity } from './activity.service.js';

function formatReview(doc) {
  return {
    id: String(doc._id),
    bookId: doc.bookId,
    userId: doc.userId,
    userName: doc.userName,
    rating: doc.rating,
    comment: doc.comment,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export async function listReviewsForBook(bookId, { rating, sort = 'createdAt', order = 'desc', page = 1, limit = 10 }) {
  // Ensure the book exists and is not soft-deleted
  getBookById(bookId);

  const collection = getReviewsCollection();
  const filter = { bookId };
  if (rating !== undefined) {
    filter.rating = rating;
  }

  const sortSpec = { [sort]: order === 'asc' ? 1 : -1, _id: -1 };
  const skip = (page - 1) * limit;

  const [docs, filteredTotal, statsAgg] = await Promise.all([
    collection.find(filter).sort(sortSpec).skip(skip).limit(limit).toArray(),
    collection.countDocuments(filter),
    collection
      .aggregate([
        { $match: { bookId } },
        {
          $group: {
            _id: '$bookId',
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  const stats = statsAgg[0] || { averageRating: 0, totalReviews: 0 };

  return {
    items: docs.map(formatReview),
    averageRating: stats.totalReviews > 0 ? Number(stats.averageRating.toFixed(2)) : 0,
    totalReviews: stats.totalReviews,
    pagination: {
      page,
      limit,
      total: filteredTotal,
      totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
    },
  };
}

export async function createReview(bookId, payload, student) {
  const book = getBookById(bookId);
  const collection = getReviewsCollection();

  const existing = await collection.findOne({ bookId, userId: student.id });
  if (existing) {
    throw new AppError('You have already reviewed this book. Edit your existing review instead.', 409);
  }

  const now = new Date();
  const doc = {
    bookId,
    userId: student.id,
    userName: student.name,
    rating: payload.rating,
    comment: payload.comment,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await collection.insertOne(doc);
    const created = formatReview({ ...doc, _id: result.insertedId });

    await recordActivity({
      action: 'REVIEW_CREATED',
      actor: student,
      targetType: 'review',
      targetId: created.id,
      details: { bookId, bookTitle: book.title, rating: created.rating },
    });

    return created;
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError('You have already reviewed this book.', 409);
    }
    throw err;
  }
}

export async function updateReview(reviewId, payload, student) {
  const collection = getReviewsCollection();
  const objectId = new ObjectId(reviewId);
  const existing = await collection.findOne({ _id: objectId });

  if (!existing) {
    throw new AppError('Review not found.', 404);
  }

  if (existing.userId !== student.id) {
    throw new AppError('You can only edit your own reviews.', 403);
  }

  const updates = {
    updatedAt: new Date(),
  };
  if (payload.rating !== undefined) updates.rating = payload.rating;
  if (payload.comment !== undefined) updates.comment = payload.comment;

  await collection.updateOne({ _id: objectId }, { $set: updates });
  const updatedDoc = await collection.findOne({ _id: objectId });
  const updated = formatReview(updatedDoc);

  await recordActivity({
    action: 'REVIEW_UPDATED',
    actor: student,
    targetType: 'review',
    targetId: updated.id,
    details: { bookId: updated.bookId, rating: updated.rating },
  });

  return updated;
}

export async function deleteReview(reviewId, actor) {
  const collection = getReviewsCollection();
  const objectId = new ObjectId(reviewId);
  const existing = await collection.findOne({ _id: objectId });

  if (!existing) {
    throw new AppError('Review not found.', 404);
  }

  if (actor.role !== 'admin' && existing.userId !== actor.id) {
    throw new AppError('You can only delete your own reviews.', 403);
  }

  await collection.deleteOne({ _id: objectId });

  await recordActivity({
    action: 'REVIEW_DELETED',
    actor,
    targetType: 'review',
    targetId: reviewId,
    details: { bookId: existing.bookId, reviewOwnerId: existing.userId },
  });

  return { id: reviewId, bookId: existing.bookId };
}
