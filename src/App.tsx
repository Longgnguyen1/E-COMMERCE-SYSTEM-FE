import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import LoadingSpinner from './components/LoadingSpinner';

// ── Auth pages ──────────────────────────────────────────────
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import ForgotPassword from './pages/Auth/ForgotPassword';

// ── Branch staff interface (full-screen dashboard) ──────────
import BranchDashboard from './pages/Branch/BranchDashboard';

// ── Admin ───────────────────────────────────────────────────
import AdminDashboard from './pages/Admin/AdminDashboard';

// ── Standalone pages (accessible outside dashboard) ─────────
import ProfilePage from './pages/Profile/ProfilePage';

// ============================================================
// App — Root router
//
// Routing strategy:
//   Unauthenticated  → /login, /register, /forgot-password
//   ADMIN role       → /admin (AdminDashboard)
//   Regular user     → /* (BranchDashboard with sidebar tabs)
//
// BranchDashboard is full-screen (has its own Layout/sidebar).
// It handles: POS, Inventory, Orders, Chat tabs internally.
// ============================================================

function App() {
  const { user, loading, initialize } = useAuthStore();

  useEffect(() => { initialize(); }, [initialize]);

  if (loading) return <LoadingSpinner />;

  // ── Unauthenticated ────────────────────────────────────────
  if (!user) {
    return (
      <Routes>
        <Route path="/login"           element={<Login />} />
        <Route path="/register"        element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="*"                element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  // ── Admin ──────────────────────────────────────────────────
  if (user.role === 'ADMIN') {
    return (
      <Routes>
        <Route path="/admin/*" element={<AdminDashboard />} />
        <Route path="*"        element={<Navigate to="/admin" replace />} />
      </Routes>
    );
  }

  // ── Regular branch user ─────────────────────────────────────
  // BranchDashboard owns its own full-screen layout (sidebar + content).
  // /profile is kept as a standalone page outside the dashboard.
  return (
    <Routes>
      <Route path="/profile"     element={<ProfilePage />} />
      <Route path="/dashboard/*" element={<BranchDashboard />} />
      <Route path="*"            element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;

