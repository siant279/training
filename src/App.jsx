import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/AppLayout';
import DashboardPage from './pages/DashboardPage';
import ConnectStravaPage from './pages/ConnectStravaPage';
import WeekPlannerPage from './pages/WeekPlannerPage';
import RacesPage from './pages/RacesPage';
import SettingsPage from './pages/SettingsPage';

function Protected({ children }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="center">Loading…</div>;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <Protected>
              <AppLayout />
            </Protected>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="strava" element={<ConnectStravaPage />} />
          <Route path="plan" element={<WeekPlannerPage />} />
          <Route path="races" element={<RacesPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
