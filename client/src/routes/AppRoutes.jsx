import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AppLayout from '../components/layout/AppLayout';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { ForgotPassword, ResetPassword } from '../pages/auth/PasswordPages';
import Dashboard from '../pages/dashboard/Dashboard';
import Workspace from '../pages/workspace/Workspace';
import Notifications from '../pages/notifications/Notifications';
import ProjectList from '../pages/projects/ProjectList';
import ProjectDetail from '../pages/projects/ProjectDetail';
import IssueList from '../pages/issues/IssueList';
import IssueDetail from '../pages/issues/IssueDetail';
import KanbanBoard from '../pages/kanban/KanbanBoard';
import Sprints from '../pages/sprints/Sprints';
import SprintDetail from '../pages/sprints/SprintDetail';
import Releases from '../pages/releases/Releases';
import ReleaseDetail from '../pages/releases/ReleaseDetail';
import Team from '../pages/team/Team';
import Discussions from '../pages/discussions/Discussions';
import ActivityTimeline from '../pages/activity/ActivityTimeline';
import Analytics from '../pages/analytics/Analytics';
import Reports from '../pages/reports/Reports';
import SLAMonitoring from '../pages/sla/SLAMonitoring';
import UserManagement from '../pages/users/UserManagement';
import Settings from '../pages/settings/Settings';
import Profile from '../pages/profile/Profile';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/projects" element={<ProjectList />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/issues" element={<IssueList />} />
          <Route path="/issues/:id" element={<IssueDetail />} />
          <Route path="/kanban" element={<KanbanBoard />} />
          <Route path="/sprints" element={<Sprints />} />
          <Route path="/sprints/:id" element={<SprintDetail />} />
          <Route path="/releases" element={<Releases />} />
          <Route path="/releases/:id" element={<ReleaseDetail />} />
          <Route path="/team" element={<Team />} />
          <Route path="/discussions" element={<Discussions />} />
          <Route path="/discussions/:id" element={<Discussions />} />
          <Route path="/activity" element={<ActivityTimeline />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/sla" element={<SLAMonitoring />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/profile" element={<Profile />} />
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/users" element={<UserManagement />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
