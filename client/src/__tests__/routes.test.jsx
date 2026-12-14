import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';
import ProtectedRoute from '../routes/ProtectedRoute';

let auth = { user: null, loading: false };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

const app = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/login" element={<p>Login page</p>} />
      <Route element={<ProtectedRoute />}><Route path="/dashboard" element={<p>Dashboard page</p>} /></Route>
      <Route element={<ProtectedRoute roles={['admin']} />}><Route path="/admin/users" element={<p>Admin page</p>} /></Route>
    </Routes>
  </MemoryRouter>,
);

describe('ProtectedRoute', () => {
  test('redirects anonymous users to login', () => { auth = { user: null, loading: false }; app('/dashboard'); expect(screen.getByText('Login page')).toBeInTheDocument(); });
  test('shows a loading state while the session is being checked', () => { auth = { user: null, loading: true }; app('/dashboard'); expect(screen.getByRole('status')).toBeInTheDocument(); });
  test('renders content for signed-in users', () => { auth = { user: { role: 'developer' }, loading: false }; app('/dashboard'); expect(screen.getByText('Dashboard page')).toBeInTheDocument(); });
  test('role-restricted routes bounce non-admins to the dashboard', () => { auth = { user: { role: 'developer' }, loading: false }; app('/admin/users'); expect(screen.queryByText('Admin page')).not.toBeInTheDocument(); expect(screen.getByText('Dashboard page')).toBeInTheDocument(); });
  test('admins can open admin routes', () => { auth = { user: { role: 'admin' }, loading: false }; app('/admin/users'); expect(screen.getByText('Admin page')).toBeInTheDocument(); });
});
