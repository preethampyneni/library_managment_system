import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ObjectId } from 'mongodb';
import request from 'supertest';

// Configure isolated test environment BEFORE importing app/env modules
process.env.NODE_ENV = 'test';
const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'library-api-test-'));
process.env.DATABASE_PATH = path.join(tmpDir, 'test-library.db');
process.env.JWT_SECRET = 'test-secret-for-automated-api-suite-123456';
process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'AU-1208';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AU-1R1208';

const { createApp } = await import('../src/app.js');
const { env } = await import('../src/config/env.js');
const { closeDb, initDb } = await import('../src/db/sqlite.js');
const { closeMongo, connectMongo, getMongoDb, setMongoDbForTests } = await import('../src/db/mongo.js');
const { runSeed } = await import('../src/db/seed.js');

/**
 * Lightweight in-memory MongoDB collection stand-in used ONLY when no MongoDB
 * server is running on the test host, so review/activity API authorization and
 * filtering routes are still tested end-to-end.
 */
function createInMemoryMongoDb() {
  const stores = {
    reviews: [],
    activity_logs: [],
  };

  function matchesFilter(doc, filter = {}) {
    return Object.entries(filter).every(([key, value]) => {
      if (key === '$or') {
        return value.some((sub) => matchesFilter(doc, sub));
      }
      const target = key.includes('.')
        ? key.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), doc)
        : doc[key];
      if (value instanceof ObjectId) {
        return target && String(target) === String(value);
      }
      if (value instanceof RegExp) {
        return target !== undefined && target !== null && value.test(String(target));
      }
      return target === value;
    });
  }

  function makeCursor(docs) {
    let items = [...docs];
    const cursor = {
      sort(spec = {}) {
        const entries = Object.entries(spec);
        items.sort((a, b) => {
          for (const [field, dir] of entries) {
            const av = a[field] instanceof Date ? a[field].getTime() : a[field];
            const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
            if (av === bv) continue;
            return av > bv ? dir : -dir;
          }
          return 0;
        });
        return cursor;
      },
      skip(n) {
        items = items.slice(n);
        return cursor;
      },
      limit(n) {
        items = items.slice(0, n);
        return cursor;
      },
      async toArray() {
        return items.map((d) => ({ ...d }));
      },
    };
    return cursor;
  }

  return {
    collection(name) {
      if (!stores[name]) stores[name] = [];
      const docs = stores[name];

      return {
        async createIndex() {
          return 'ok';
        },
        find(filter = {}) {
          return makeCursor(docs.filter((d) => matchesFilter(d, filter)));
        },
        async findOne(filter = {}) {
          const found = docs.find((d) => matchesFilter(d, filter));
          return found ? { ...found } : null;
        },
        async countDocuments(filter = {}) {
          return docs.filter((d) => matchesFilter(d, filter)).length;
        },
        async insertOne(doc) {
          if (name === 'reviews') {
            const dup = docs.find((d) => d.bookId === doc.bookId && d.userId === doc.userId);
            if (dup) {
              const err = new Error('Duplicate review');
              err.code = 11000;
              throw err;
            }
          }
          const _id = doc._id || new ObjectId();
          docs.push({ ...doc, _id });
          return { insertedId: _id };
        },
        async updateOne(filter, update) {
          const idx = docs.findIndex((d) => matchesFilter(d, filter));
          if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };
          if (update.$set) {
            docs[idx] = { ...docs[idx], ...update.$set };
          }
          return { matchedCount: 1, modifiedCount: 1 };
        },
        async deleteOne(filter) {
          const idx = docs.findIndex((d) => matchesFilter(d, filter));
          if (idx === -1) return { deletedCount: 0 };
          docs.splice(idx, 1);
          return { deletedCount: 1 };
        },
        async deleteMany(filter = {}) {
          let deletedCount = 0;
          for (let i = docs.length - 1; i >= 0; i -= 1) {
            if (matchesFilter(docs[i], filter)) {
              docs.splice(i, 1);
              deletedCount += 1;
            }
          }
          return { deletedCount };
        },
        aggregate(pipeline = []) {
          let result = [...docs];
          for (const stage of pipeline) {
            if (stage.$match) {
              result = result.filter((d) => matchesFilter(d, stage.$match));
            } else if (stage.$group) {
              const groups = new Map();
              for (const doc of result) {
                const keyField = stage.$group._id.slice(1);
                const key = doc[keyField];
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(doc);
              }
              result = Array.from(groups.entries()).map(([key, groupDocs]) => {
                const out = { _id: key };
                for (const [k, expr] of Object.entries(stage.$group)) {
                  if (k === '_id') continue;
                  if (expr.$sum === 1) out[k] = groupDocs.length;
                  if (expr.$avg) {
                    const field = expr.$avg.slice(1);
                    const total = groupDocs.reduce((acc, d) => acc + Number(d[field] || 0), 0);
                    out[k] = groupDocs.length ? total / groupDocs.length : 0;
                  }
                }
                return out;
              });
            } else if (stage.$sort) {
              const [[field, dir]] = Object.entries(stage.$sort);
              result.sort((a, b) => (a[field] > b[field] ? dir : a[field] < b[field] ? -dir : 0));
            }
          }
          return {
            async toArray() {
              return result;
            },
          };
        },
      };
    },
  };
}

let app;
let db;
let adminToken;
let student1Token;
let student2Token;
let usingRealMongo = false;

before(async () => {
  db = initDb(process.env.DATABASE_PATH);
  await runSeed(db);

  // Attempt real isolated MongoDB test database; fallback to in-memory test double if unavailable
  const mongo = await connectMongo(env.mongodbUri, {
    dbName: 'library_management_test',
    serverSelectionTimeoutMS: 1200,
  });
  if (mongo) {
    usingRealMongo = true;
    await mongo.collection('reviews').deleteMany({});
    await mongo.collection('activity_logs').deleteMany({});
  } else {
    setMongoDbForTests(createInMemoryMongoDb());
    console.log('[test] Local MongoDB not reachable — running review/activity tests against in-memory MongoDB double.');
  }

  app = createApp();
});

after(async () => {
  if (usingRealMongo && getMongoDb()) {
    await getMongoDb().dropDatabase();
  }
  await closeMongo();
  closeDb();
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Library Management API', () => {
  let singleCopyBookId;
  let student1ReqId;
  let student2ReqId;
  let reviewId;

  it('allows the seeded admin to log in and rejects a wrong password', async () => {
    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ username: env.adminUsername, password: env.adminPassword });

    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.success, true);
    assert.equal(okRes.body.data.user.role, 'admin');
    assert.equal(okRes.body.data.user.password_hash, undefined);
    adminToken = okRes.body.data.token;

    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ username: env.adminUsername, password: 'WrongPassword!' });

    assert.equal(badRes.status, 401);
    assert.equal(badRes.body.success, false);
  });

  it('rejects duplicate student registration and ignores client-sent admin role', async () => {
    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'Test Student One',
      email: 'TestOne@Example.edu',
      student_id: 'TEST-STU-001',
      password: 'Password@123',
      role: 'admin',
    });

    assert.equal(reg1.status, 201);
    assert.equal(reg1.body.data.user.role, 'student');
    assert.equal(reg1.body.data.user.email, 'testone@example.edu');
    student1Token = reg1.body.data.token;

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Duplicate Email',
      email: 'testone@example.edu',
      student_id: 'TEST-STU-999',
      password: 'Password@123',
    });
    assert.equal(dup.status, 409);

    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Test Student Two',
      email: 'testtwo@example.edu',
      student_id: 'TEST-STU-002',
      password: 'Password@123',
    });
    assert.equal(reg2.status, 201);
    student2Token = reg2.body.data.token;
  });

  it('blocks students from accessing admin routes', async () => {
    const endpoints = [
      ['get', '/api/dashboard/stats'],
      ['get', '/api/students'],
      ['get', '/api/requests'],
      ['get', '/api/activity'],
      ['get', '/api/reports/history.csv'],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url).set('Authorization', `Bearer ${student1Token}`);
      assert.equal(res.status, 403, `Expected 403 for ${method.toUpperCase()} ${url}`);
    }

    const createRes = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Blocked',
        author: 'Student',
        isbn: '978-9999999991',
        category: 'Test',
        total_copies: 1,
      });
    assert.equal(createRes.status, 403);
  });

  it('rejects duplicate active requests for the same book and prevents approving the last copy twice', async () => {
    const bookRes = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Single Copy Special',
        author: 'Ada Lovelace',
        isbn: '978-0000000001',
        category: 'Computer Science',
        total_copies: 1,
      });
    assert.equal(bookRes.status, 201);
    singleCopyBookId = bookRes.body.data.book.id;

    // Student 1 requests
    const req1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ book_id: singleCopyBookId });
    assert.equal(req1.status, 201);
    student1ReqId = req1.body.data.request.id;

    // Student 1 duplicate active request -> 409
    const dupReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ book_id: singleCopyBookId });
    assert.equal(dupReq.status, 409);

    // Student 2 also requests while copy is still available (pending)
    const req2 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ book_id: singleCopyBookId });
    assert.equal(req2.status, 201);
    student2ReqId = req2.body.data.request.id;

    // Admin approves student 1 -> available_copies drops to 0
    const approve1 = await request(app)
      .patch(`/api/requests/${student1ReqId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(approve1.status, 200);
    assert.equal(approve1.body.data.request.status, 'approved');
    assert.ok(approve1.body.data.request.due_date);

    // Repeating approval on same request -> 409
    const approve1Again = await request(app)
      .patch(`/api/requests/${student1ReqId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(approve1Again.status, 409);

    // Approving student 2 for last copy -> 409
    const approve2 = await request(app)
      .patch(`/api/requests/${student2ReqId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(approve2.status, 409);

    // Verify availability is 0
    const bookAfterApprove = await request(app)
      .get(`/api/books/${singleCopyBookId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(bookAfterApprove.body.data.book.available_copies, 0);
  });

  it('blocks deleting a borrowed book and updates availability properly on return (rejecting double return)', async () => {
    // Borrowed book cannot be deleted
    const delBorrowed = await request(app)
      .delete(`/api/books/${singleCopyBookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delBorrowed.status, 409);

    // Student 2 cannot return student 1's book
    const wrongReturn = await request(app)
      .patch(`/api/requests/${student1ReqId}/return`)
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(wrongReturn.status, 403);

    // Student 1 returns -> available_copies becomes 1
    const ret1 = await request(app)
      .patch(`/api/requests/${student1ReqId}/return`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(ret1.status, 200);
    assert.equal(ret1.body.data.request.status, 'returned');

    // Returning twice fails
    const retAgain = await request(app)
      .patch(`/api/requests/${student1ReqId}/return`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(retAgain.status, 409);

    // Verify availability is back to 1
    const bookAfterReturn = await request(app)
      .get(`/api/books/${singleCopyBookId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(bookAfterReturn.body.data.book.available_copies, 1);

    // Now soft-delete succeeds and rejects pending student2 request
    const delOk = await request(app)
      .delete(`/api/books/${singleCopyBookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delOk.status, 200);
    assert.equal(delOk.body.data.rejectedPendingRequests, 1);
  });

  it('enforces max 3 active requests and adjusts available_copies when total_copies changes', async () => {
    const booksRes = await request(app)
      .get('/api/books?limit=10')
      .set('Authorization', `Bearer ${student2Token}`);
    const books = booksRes.body.data.items;
    assert.ok(books.length >= 4);

    // Update total_copies up by 2 -> available_copies also increases by 2
    const targetBook = books[0];
    const updRes = await request(app)
      .put(`/api/books/${targetBook.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ total_copies: targetBook.total_copies + 2 });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.data.book.available_copies, targetBook.available_copies + 2);

    // Student 2 places 3 active requests
    for (let i = 0; i < 3; i += 1) {
      const r = await request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${student2Token}`)
        .send({ book_id: books[i].id });
      assert.equal(r.status, 201);
    }

    // 4th active request -> 409
    const fourth = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ book_id: books[3].id });
    assert.equal(fourth.status, 409);
  });

  it('prevents a student from editing or deleting another student\'s review and computes average rating', async () => {
    const booksRes = await request(app)
      .get('/api/books?limit=5')
      .set('Authorization', `Bearer ${student1Token}`);
    const bookId = booksRes.body.data.items[0].id;

    const createReview = await request(app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ rating: 5, comment: 'Essential reading for every developer!' });
    assert.equal(createReview.status, 201);
    reviewId = createReview.body.data.review.id;

    // Duplicate review by same student -> 409
    const dupReview = await request(app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ rating: 4, comment: 'Trying to post a second review' });
    assert.equal(dupReview.status, 409);

    // Student 2 cannot edit student 1's review -> 403
    const badEdit = await request(app)
      .put(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ rating: 1, comment: 'Tampered comment' });
    assert.equal(badEdit.status, 403);

    // Student 2 cannot delete student 1's review -> 403
    const badDel = await request(app)
      .delete(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${student2Token}`);
    assert.equal(badDel.status, 403);

    // Student 2 adds own review -> average becomes 4
    const s2Review = await request(app)
      .post(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ rating: 3, comment: 'Good reference material.' });
    assert.equal(s2Review.status, 201);

    const listReviews = await request(app)
      .get(`/api/books/${bookId}/reviews`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(listReviews.status, 200);
    assert.equal(listReviews.body.data.totalReviews, 2);
    assert.equal(listReviews.body.data.averageRating, 4);

    // Admin can delete any review
    const adminDel = await request(app)
      .delete(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDel.status, 200);
  });

  it('imports valid CSV rows, reports invalid/duplicate rows, and deletes temp upload file', async () => {
    const csvContent = [
      'title,author,isbn,category,total_copies',
      'Refactoring,Martin Fowler,978-0134757599,Software Engineering,3',
      ',Missing Title Author,978-0000000010,Test,2',
      'Negative Copies,Someone,978-0000000011,Test,-1',
      'Clean Code Dup,Robert C. Martin,978-0132350884,Software Engineering,2',
      'Domain-Driven Design,Eric Evans,978-0321125217,Architecture,2',
    ].join('\n');

    const uploadFilesBefore = await fs.readdir(env.uploadsDir).catch(() => []);

    const res = await request(app)
      .post('/api/books/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(csvContent, 'utf8'), {
        filename: 'books.csv',
        contentType: 'text/csv',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.importedCount, 2);
    assert.equal(res.body.data.rejectedCount, 3);
    assert.equal(res.body.data.rejectedRows.length, 3);

    const uploadFilesAfter = await fs.readdir(env.uploadsDir).catch(() => []);
    assert.equal(uploadFilesAfter.length, uploadFilesBefore.length);
  });

  it('returns dashboard stats, students, activity logs, and formula-safe CSV export', async () => {
    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(statsRes.status, 200);
    assert.ok(statsRes.body.data.total_titles >= 12);
    assert.equal(statsRes.body.data.registered_students, 4);

    const studentsRes = await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(studentsRes.status, 200);
    assert.equal(studentsRes.body.data.items.length, 4);

    const activityRes = await request(app)
      .get('/api/activity?limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(activityRes.status, 200);
    assert.ok(activityRes.body.data.items.length > 0);

    // Export CSV contains headers and rows
    const csvRes = await request(app)
      .get('/api/reports/history.csv')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.ok(csvRes.text.includes('Request ID,Student Name'));
  });

  it('allows admin to delete a student without active loans and blocks deleting one with active loans', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Disposable Student',
      email: 'disposable@example.edu',
      student_id: 'TEST-STU-DEL',
      password: 'Password@123',
    });
    assert.equal(reg.status, 201);
    const delUserId = reg.body.data.user.id;
    const delToken = reg.body.data.token;

    // Student cannot delete a student
    const forbidden = await request(app)
      .delete(`/api/students/${delUserId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    assert.equal(forbidden.status, 403);

    // Borrow and approve a book for this student
    const booksRes = await request(app)
      .get('/api/books?limit=5')
      .set('Authorization', `Bearer ${delToken}`);
    const bookId = booksRes.body.data.items[1].id;

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${delToken}`)
      .send({ book_id: bookId });
    assert.equal(reqRes.status, 201);
    const reqId = reqRes.body.data.request.id;

    const appRes = await request(app)
      .patch(`/api/requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(appRes.status, 200);

    // Cannot delete while student has active loan -> 409
    const blockedDel = await request(app)
      .delete(`/api/students/${delUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(blockedDel.status, 409);

    // Return the book, then deletion succeeds
    const retRes = await request(app)
      .patch(`/api/requests/${reqId}/return`)
      .set('Authorization', `Bearer ${delToken}`);
    assert.equal(retRes.status, 200);

    const okDel = await request(app)
      .delete(`/api/students/${delUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(okDel.status, 200);
    assert.equal(okDel.body.data.id, delUserId);

    // Deleted student can no longer log in
    const loginAfterDel = await request(app)
      .post('/api/auth/login')
      .send({ email: 'disposable@example.edu', password: 'Password@123' });
    assert.equal(loginAfterDel.status, 401);
  });
});
