# Library Management System

A full-stack **Library Management System** built for the **Backend Development Fundamentals** course. It uses a single Node.js + Express backend (with **SQLite** for relational data and **MongoDB** for reviews and activity logs) and a single React + Vite frontend with two roles (**Student** and **Admin**).

---

## Tech Stack

- **Backend:** Node.js (ES modules), Express, SQLite (`better-sqlite3`), MongoDB (`mongodb` official driver), `jsonwebtoken`, `bcryptjs`, `zod`, `cors`, `dotenv`, `morgan`, `multer`, `csv-parse`, Node `stream/promises` (`pipeline`), `fs/promises`
- **Frontend:** React, Vite, React Router, Axios, plain CSS
- **Testing:** `node:test`, `node:assert/strict`, `supertest`

---

## Folder Structure

```text
library-management/
  backend/
    src/
      config/       # Environment loader (enforces JWT_SECRET)
      db/           # SQLite schema/connection, MongoDB shared client, seed script
      middleware/   # JWT auth, role checks, Zod validation, Multer CSV upload, 404 & error logger
      routes/       # Express route modules
      controllers/  # Thin HTTP controllers
      services/     # Transactions, MongoDB CRUD/aggregations, CSV stream import/export
      validators/   # Zod request schemas
      utils/        # AppError, dates, error.log writer, formula-safe CSV helper
      app.js
      server.js
    tests/
      api.test.js
    .env.example
  frontend/
    src/
      api/          # Axios client (JWT interceptor, 401 logout) & API wrappers
      context/      # AuthContext
      components/   # Layouts, ProtectedRoute, UI primitives, Icons
      pages/        # StudentLogin, AdminLogin, StudentRegister
        student/    # BrowseBooks, BookDetails (with Reviews), MyBooks
        admin/      # Dashboard, ManageBooks (CSV Import/Export), Requests, BorrowedOverdue, Students, History, Activity
      styles/       # Plain CSS design system & responsive layouts
      App.jsx
      main.jsx
    .env.example
  README.md
  .gitignore
```

---

## Prerequisites

- **Node.js LTS** (tested with Node `v24.17.0` on Windows; `>= 20.0.0` supported)
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas — required for **reviews** and **activity logs**)

---

## Setup Instructions

### 1. Backend Setup

```bash
cd library-management/backend
npm install
```

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Seed the database (idempotent — safe to run multiple times without creating duplicates):

```bash
npm run seed
```

Start the backend server (runs on `http://localhost:5000`):

```bash
npm run dev
# or for production:
npm start
```

Run the automated API test suite:

```bash
npm test
```

### 2. Frontend Setup

```bash
cd library-management/frontend
npm install
```

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Start the Vite dev server (runs on `http://localhost:5173`):

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Environment Variables

### `backend/.env`

| Variable | Description | Example |
|---|---|---|
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | `development` |
| `FRONTEND_URL` | Allowed CORS origin for the frontend | `http://localhost:5173` |
| `JWT_SECRET` | Secret key for signing JWTs (**required** — server refuses to start without it) | *(long random string)* |
| `JWT_EXPIRES_IN` | JWT expiration window | `1d` |
| `DATABASE_PATH` | Path to the SQLite database file | `./data/library.db` |
| `MONGODB_URI` | MongoDB connection string (local or Atlas) | `mongodb://127.0.0.1:27017/library_management` |
| `ADMIN_USERNAME` | Seeded admin username | `AU-1208` |
| `ADMIN_PASSWORD` | Seeded admin password (stored only as bcrypt hash) | *(set in `.env`)* |

### `frontend/.env`

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base URL for backend API requests | `http://localhost:5000/api` |

---

## MongoDB Setup (Local or Atlas)

This project uses **one shared MongoDB client** (`backend/src/db/mongo.js`) to store:
- `reviews` — student book reviews (unique compound index `{ bookId: 1, userId: 1 }`)
- `activity_logs` — audit trail for login, book changes, requests, approvals, rejections, returns, and reviews

### Option A: Local MongoDB
1. Install MongoDB Community Server and ensure the `mongod` service is running on port `27017`.
2. Set in `backend/.env`:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/library_management
   ```
3. Start the backend; indexes are created automatically on startup.

### Option B: MongoDB Atlas (Cloud)
1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a database user and add your IP address (or `0.0.0.0/0` for coursework dev) in **Network Access**.
3. Copy the Node.js driver connection string and set it in `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster-url>/library_management?retryWrites=true&w=majority
   ```
4. Restart the backend. Check `GET http://localhost:5000/api/health` — `mongoConnected` should be `true`.

> **Note:** If MongoDB is temporarily unreachable, the core SQLite library workflows keep working, and failed `activity_logs` writes are recorded in `backend/logs/error.log` without failing the main action. Review and Activity Log API endpoints return HTTP `503` until MongoDB is reachable.

---

## Seeded Login Details

Running `npm run seed` creates **1 admin**, **2 students**, and **10 books**.

- **Admin Login** (`/admin/login`): uses `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `backend/.env` (never exposed in frontend code).
  - Username: `AU-1208`
  - Password: `AU-1R1208`
- **Student Logins** (`/login`):
  - `aarav.sharma@student.edu` / `Password@123` (`STU-2026-001`)
  - `diya.patel@student.edu` / `Password@123` (`STU-2026-002`)

---

## API Reference (Prefix: `/api`)

All JSON responses follow `{ "success": true, "data": ... }` or `{ "success": false, "message": "..." }`.

### Auth
| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a student (role forced to `student`) |
| POST | `/api/auth/login` | Public | Student (`email` + `password`) or Admin (`username` + `password`) |
| GET | `/api/auth/me` | Logged in | Current authenticated user |

### Books & CSV Import
| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/books?search=&available=&page=&limit=` | Logged in | List/search active books by title or author |
| GET | `/api/books/:id` | Logged in | Book details |
| POST | `/api/books` | Admin | Add a new book |
| PUT | `/api/books/:id` | Admin | Update book (adjusts `available_copies` by `total_copies` delta) |
| DELETE | `/api/books/:id` | Admin | Soft delete book (blocked if borrowed; rejects pending requests) |
| POST | `/api/books/import` | Admin | Streamed CSV import (`.csv` only, max 2 MB, reports rejected rows, deletes temp file) |

### Borrowing & Returning
| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/requests` | Student | Create borrow request (available copy, no duplicate active, max 3 active) |
| GET | `/api/requests/my` | Student | Own borrow requests and history (dynamic `is_overdue`) |
| PATCH | `/api/requests/:id/return` | Student (owner) | Transactional return (`+1 available_copies`) |
| GET | `/api/requests?status=&overdue=&search=` | Admin | All requests and history with filters |
| PATCH | `/api/requests/:id/approve` | Admin | Transactional approval (`-1 available_copies`, `due_date` = +14 days) |
| PATCH | `/api/requests/:id/reject` | Admin | Reject pending request |

### Dashboard, Students & CSV Export
| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/dashboard/stats` | Admin | Totals (titles, copies, available, borrowed, students, pending, overdue) + overdue list |
| GET | `/api/students` | Admin | Registered students with active loan counts |
| DELETE | `/api/students/:id` | Admin | Delete a student and their borrowing history/reviews (blocked if active loans exist) |
| GET | `/api/reports/history.csv` | Admin | Streamed CSV export with spreadsheet formula-injection protection |

### MongoDB Reviews & Activity Logs
| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/books/:id/reviews?rating=&sort=&order=&page=&limit=` | Logged in | Filtered, sorted, paginated reviews + aggregated average rating |
| POST | `/api/books/:id/reviews` | Student | Create review (1 per student per book) |
| PUT | `/api/reviews/:id` | Student (owner) | Edit own review |
| DELETE | `/api/reviews/:id` | Student (owner) / Admin | Delete own review (admin can delete any) |
| GET | `/api/activity?action=&role=&search=&sort=&page=&limit=` | Admin | Filtered, sorted, paginated activity logs |

---

## Cloud Deployment (Vercel + Railway)

Both `frontend/` and `backend/` are deployment-ready:

### Frontend on Vercel (`Root Directory: frontend`)
- Uses `frontend/vercel.json` for SPA route rewrites (`/(.*) -> /index.html`).
- Set `VITE_API_URL` in Vercel Project Environment Variables to your hosted backend API URL (e.g. `https://<your-backend>.up.railway.app/api`).

### Backend on Railway (Recommended for SQLite Persistence) or Vercel
- **Railway (recommended for SQLite):** Set Root Directory to `/backend`, attach a persistent volume at `/data` with `DATABASE_PATH=/data/library.db`, and set `PORT`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and optionally `MONGODB_URI`.
- **Vercel Serverless (`Root Directory: backend`):** `backend/src/app.js` and `backend/src/server.js` export the Express `app` directly per Vercel's Node backend convention, initialize SQLite + auto-seed lazily on cold start, and automatically use `os.tmpdir()` (`/tmp/library-management`) when `VERCEL=1` is detected. Set `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `FRONTEND_URL`, and `MONGODB_URI` in Vercel Environment Variables. *(Note: SQLite on Vercel Serverless runs in ephemeral `/tmp` storage and resets between cold starts; use Railway with a volume or an external database for persistent SQLite data.)*

---

## Course Concept Mapping

| Concept | Implementation Files |
|---|---|
| Node.js and Express | [server.js](backend/src/server.js), [app.js](backend/src/app.js), `backend/src/routes/`, `backend/src/controllers/` |
| SQLite & database operations (joins, transactions) | [sqlite.js](backend/src/db/sqlite.js), [seed.js](backend/src/db/seed.js), [book.service.js](backend/src/services/book.service.js), [request.service.js](backend/src/services/request.service.js), [dashboard.service.js](backend/src/services/dashboard.service.js) |
| REST APIs and Zod validation | `backend/src/validators/`, [validate.js](backend/src/middleware/validate.js) |
| Authentication & user management (JWT, bcrypt) | [auth.service.js](backend/src/services/auth.service.js), [auth.controller.js](backend/src/controllers/auth.controller.js), [auth.js](backend/src/middleware/auth.js) |
| Middleware, authorization & error logging | [auth.js](backend/src/middleware/auth.js), [notFound.js](backend/src/middleware/notFound.js), [errorHandler.js](backend/src/middleware/errorHandler.js), [logger.js](backend/src/utils/logger.js) (`logs/error.log`) |
| File handling & async operations (`fs/promises`, `async/await`) | [logger.js](backend/src/utils/logger.js), [upload.js](backend/src/middleware/upload.js), [csv.service.js](backend/src/services/csv.service.js) |
| Streams & data processing (`pipeline`, `csv-parse`, `Transform`) | [csv.service.js](backend/src/services/csv.service.js), [csv.js](backend/src/utils/csv.js), [book.routes.js](backend/src/routes/book.routes.js), [report.routes.js](backend/src/routes/report.routes.js) |
| MongoDB & Node.js integration (shared client) | [mongo.js](backend/src/db/mongo.js) |
| MongoDB CRUD, queries & aggregation | [review.service.js](backend/src/services/review.service.js), [activity.service.js](backend/src/services/activity.service.js) |
| MongoDB APIs & authorization | [review.routes.js](backend/src/routes/review.routes.js), [activity.routes.js](backend/src/routes/activity.routes.js), [review.controller.js](backend/src/controllers/review.controller.js), [activity.controller.js](backend/src/controllers/activity.controller.js) |

---

## Design Decisions & Assumptions

- Dates are stored as **UTC ISO-8601 strings** and displayed in the user's local timezone via `toLocaleString()`.
- **Overdue status** is never stored in the database; it is calculated dynamically on read (`status === 'approved' && due_date < now`).
- **Soft deletes** (`is_deleted = 1`) preserve borrowing history. Deleting a book is blocked while any copy is borrowed, and pending requests for that book are automatically marked `rejected`.
- **CSV import** expects headers `title,author,isbn,category,total_copies` (trimmed, case-insensitive). Invalid or duplicate-ISBN rows are reported without aborting valid rows, and the temporary upload file is deleted in a `finally` block.
- **CSV export** protects against spreadsheet formula injection by prefixing values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote `'`.
- **Activity log resilience:** MongoDB errors during audit log insertion are appended to `backend/logs/error.log` so primary user actions always complete.
- **Automated tests:** `backend/tests/api.test.js` runs against an isolated temporary SQLite database and attempts a real isolated MongoDB database (`library_management_test`), falling back to an in-memory MongoDB double only when no MongoDB server is reachable on the host.
