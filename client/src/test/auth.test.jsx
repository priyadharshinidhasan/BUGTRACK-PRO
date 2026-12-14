import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/authService', () => ({
  authService: { me: vi.fn(), login: vi.fn(), logout: vi.fn(), register: vi.fn() },
}));
import { authService } from '../services/authService';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import Login from '../pages/auth/Login';
import ProtectedRoute from '../routes/ProtectedRoute';

const wrap = (ui, path = '/login') => render(
  <MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider>{ui}</AuthProvider></ToastProvider></MemoryRouter>,
);

beforeEach(() => { vi.clearAllMocks(); authService.me.mockRejectedValue(new Error('401')); });

describe('Login form', () => {
  it('shows validation errors and does not call the API for empty or invalid input', async () => {
    wrap(<Routes><Route path="/login" element={<Login />} /></Routes>);
    await userEvent.click(await screen.findByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(authService.login).not.toHaveBeenCalled();
  });
  it('toggles password visibility', async () => {
    wrap(<Routes><Route path="/login" element={<Login />} /></Routes>);
    const input = await screen.findByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(input).toHaveAttribute('type', 'text');
  });
  it('shows the server error for bad credentials', async () => {
    authService.login.mockRejectedValue({ userMessage: 'Incorrect email or password' });
    wrap(<Routes><Route path="/login" element={<Login />} /></Routes>);
    await userEvent.type(await screen.findByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'WrongPass1');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  });
  it('signs in and sends the user to the protected page', async () => {
    authService.login.mockResolvedValue({ user: { id: '1', name: 'Ada', role: 'admin', email: 'a@b.co' } });
    wrap(<Routes><Route path="/login" element={<Login />} /><Route element={<ProtectedRoute />}><Route path="/dashboard" element={<p>Secret dashboard</p>} /></Route></Routes>);
    await userEvent.type(await screen.findByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rdTest');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Secret dashboard')).toBeInTheDocument();
    expect(authService.login).toHaveBeenCalledWith(expect.objectContaining({ email: 'a@b.co' }));
  });
});

describe('ProtectedRoute', () => {
  const tree = (roles) => (
    <Routes><Route path="/login" element={<p>Login page</p>} /><Route path="/dashboard" element={<p>Dashboard page</p>} />
      <Route element={<ProtectedRoute roles={roles} />}><Route path="/secret" element={<p>Secret page</p>} /></Route></Routes>
  );
  it('redirects anonymous visitors to the login page', async () => {
    wrap(tree(), '/secret');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
  it('lets a signed-in user through', async () => {
    authService.me.mockResolvedValue({ user: { id: '1', name: 'Ada', role: 'developer' } });
    wrap(tree(), '/secret');
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
  });
  it('blocks roles that are not allowed and sends them to the dashboard', async () => {
    authService.me.mockResolvedValue({ user: { id: '1', name: 'Dev', role: 'developer' } });
    wrap(tree(['admin']), '/secret');
    await waitFor(() => expect(screen.getByText('Dashboard page')).toBeInTheDocument());
    expect(screen.queryByText('Secret page')).not.toBeInTheDocument();
  });
});
