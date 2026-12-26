import { getActivityLogsCollection, requireMongoDb } from '../db/mongo.js';
import { logError } from '../utils/logger.js';

/**
 * Records an activity entry in MongoDB.
 * Failures are logged to logs/error.log and never throw so the primary action succeeds.
 */
export async function recordActivity({
  action,
  actor = null,
  targetType = null,
  targetId = null,
  details = {},
}) {
  try {
    const collection = getActivityLogsCollection();
    if (!collection) {
      return;
    }

    await collection.insertOne({
      action,
      actorId: actor?.id ?? null,
      actorName: actor?.name || actor?.username || 'System',
      actorRole: actor?.role || null,
      targetType,
      targetId: targetId ?? null,
      details,
      createdAt: new Date(),
    });
  } catch (err) {
    await logError(err, { source: 'activity.recordActivity', action, targetType, targetId });
  }
}

export async function listActivityLogs({
  action,
  role,
  search,
  sort = 'desc',
  page = 1,
  limit = 20,
}) {
  const db = requireMongoDb();
  const collection = db.collection('activity_logs');

  const filter = {};
  if (action) {
    filter.action = action;
  }
  if (role) {
    filter.actorRole = role;
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { actorName: regex },
      { action: regex },
      { targetType: regex },
      { 'details.title': regex },
      { 'details.bookTitle': regex },
      { 'details.email': regex },
      { 'details.username': regex },
      { 'details.studentName': regex },
    ];
  }

  const sortDirection = sort === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const [items, total, actionSummary] = await Promise.all([
    collection
      .find(filter)
      .sort({ createdAt: sortDirection })
      .skip(skip)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
    collection
      .aggregate([
        { $group: { _id: '$action', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ])
      .toArray(),
  ]);

  return {
    items: items.map((doc) => ({
      id: String(doc._id),
      action: doc.action,
      actorId: doc.actorId,
      actorName: doc.actorName,
      actorRole: doc.actorRole,
      targetType: doc.targetType,
      targetId: doc.targetId,
      details: doc.details || {},
      createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    actionSummary: actionSummary.map((row) => ({ action: row._id, count: row.count })),
  };
}
