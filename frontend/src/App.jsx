import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/AdminLayout.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute.jsx';
import StudentLayout from './components/StudentLayout.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import StudentLogin from './pages/StudentLogin.jsx';
import StudentRegister from './pages/StudentRegister.jsx';
import Activity from './pages/admin/Activity.jsx';
import BorrowedOverdue from './pages/admin/BorrowedOverdue.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import History from './pages/admin/History.jsx';
import ManageBooks from './pages/admin/ManageBooks.jsx';
import Requests from './pages/admin/Requests.jsx';
import Students from './pages/admin/Students.jsx';
import BookDetails from './pages/student/BookDetails.jsx';
import BrowseBooks from './pages/student/BrowseBooks.jsx';
import MyBooks from './pages/student/MyBooks.jsx';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/books'} replace />;
}

function BookDetailsRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return user.role === 'admin' ? (
    <AdminLayout />
  ) : (
    <StudentLayout />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* Public auth routes */}
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <StudentLogin />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <StudentRegister />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/admin/login"
            element={
              <PublicOnlyRoute>
                <AdminLogin />
              </PublicOnlyRoute>
            }
          />

          {/* Shared book details route (renders inside role's layout) */}
          <Route path="/books/:id" element={<BookDetailsRoute />}>
            <Route index element={<BookDetails />} />
          </Route>

          {/* Student routes */}
          <Route
            element={
              <ProtectedRoute role="student">
                <StudentLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/books" element={<BrowseBooks />} />
            <Route path="/my-books" element={<MyBooks />} />
          </Route>

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="books" element={<ManageBooks />} />
            <Route path="requests" element={<Requests />} />
            <Route path="borrowed" element={<BorrowedOverdue />} />
            <Route path="students" element={<Students />} />
            <Route path="history" element={<History />} />
            <Route path="activity" element={<Activity />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
