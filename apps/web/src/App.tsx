import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './stores/auth.js';
import Login from './pages/Login.js';
import Register from './pages/Register.js';
import DashboardLayout from './pages/DashboardLayout.js';
import Overview from './pages/Overview.js';
import Approvals from './pages/Approvals.js';
import LiveStatus from './pages/LiveStatus.js';
import WhatsAppSender from './pages/WhatsAppSender.js';
import BulkInvite from './pages/BulkInvite.js';
import Reports from './pages/Reports.js';
import Teams from './pages/Teams.js';
import Leaderboard from './pages/Leaderboard.js';
import Settings from './pages/Settings.js';
import AuditLog from './pages/AuditLog.js';

export default function App() {
  const { user, hydrate } = useAuth();
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
      <Route element={user ? <DashboardLayout /> : <Navigate to="/login" replace />}>
        <Route path="/" element={<Overview />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/live" element={<LiveStatus />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/whatsapp" element={<WhatsAppSender />} />
        <Route path="/invites" element={<BulkInvite />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/audit" element={<AuditLog />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
