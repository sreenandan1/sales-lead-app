import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import Leads from './pages/Leads.jsx';
import LeadFormPage from './pages/LeadFormPage.jsx';
import LeadDetail from './pages/LeadDetail.jsx';
import FollowUps from './pages/FollowUps.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminSalesmen from './pages/AdminSalesmen.jsx';
import AdminLeads from './pages/AdminLeads.jsx';
import AdminActivity from './pages/AdminActivity.jsx';
import AdminProfile from './pages/AdminProfile.jsx';

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  return children;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Home />} />
      <Route element={<Guard role="salesman"><Layout role="salesman" /></Guard>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/follow-ups" element={<FollowUps />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/leads/new" element={<LeadFormPage />} />
        <Route path="/leads/:id" element={<LeadDetail />} />
        <Route path="/leads/:id/edit" element={<LeadFormPage />} />
      </Route>
      <Route element={<Guard role="admin"><Layout role="admin" /></Guard>}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/follow-ups" element={<FollowUps admin />} />
        <Route path="/admin/salesmen" element={<AdminSalesmen />} />
        <Route path="/admin/leads" element={<AdminLeads />} />
        <Route path="/admin/leads/:id" element={<LeadDetail admin />} />
        <Route path="/admin/activity" element={<AdminActivity />} />
        <Route path="/admin/profile" element={<AdminProfile />} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
