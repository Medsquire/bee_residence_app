import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HouseholdProvider } from './context/HouseholdContext';
import { ToastProvider } from './context/ToastContext';
import { GlobalApiShimmerBar } from './components/common/Shimmer';

import Layout from './components/layout/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import VisitorsPage from './pages/VisitorsPage';
import PreApprovedPage from './pages/PreApprovedPage';
import ServicesPage from './pages/ServicesPage';
import VehiclesPage from './pages/VehiclesPage';
import NotificationsPage from './pages/NotificationsPage';
import FamilyPage from './pages/FamilyPage';
import ClubAccessPage from './pages/ClubAccessPage';
import ProfilePage from './pages/ProfilePage';
import NotFoundPage from './pages/NotFoundPage';

function AuthBootScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#e8f2ff] via-[#dbeafe] to-[#e0e7ff] dark:from-[#070d1a] dark:via-[#0b1730] dark:to-[#0f172a]">
      <div className="w-8 h-8 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" aria-label="Loading session" />
    </div>
  );
}

// Protected Route Guard
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthBootScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

// Public Route Guard (prevents visiting /login when already logged in)
function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthBootScreen />;
  }

  if (isAuthenticated) {
    const from = location.state?.from;
    const redirectTo = from?.pathname && from.pathname !== '/login'
      ? `${from.pathname}${from.search || ''}${from.hash || ''}`
      : '/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public Route */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      {/* Protected Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="visitors" element={<VisitorsPage />} />
        <Route path="pre-approved" element={<Navigate to="/visitors?tab=pre-approved" replace />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="vehicles" element={<VehiclesPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="family" element={<FamilyPage />} />
        <Route path="club-access" element={<ClubAccessPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <GlobalApiShimmerBar />
      <ToastProvider>
        <AuthProvider>
          <HouseholdProvider>
            <AppRoutes />
          </HouseholdProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
