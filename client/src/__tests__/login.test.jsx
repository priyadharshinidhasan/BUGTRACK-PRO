import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import Login from '../pages/auth/Login';

const login = vi.fn();
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, login, sessionMessage: '' }) }));

const setup = () => render(<MemoryRouter><Login /></MemoryRouter>);

describe('Login form', () => {
  beforeEach(() => login.mockReset());
  test('shows validation messages for empty and invalid input and does not call the API', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });
  test('submits valid credentials', async () => {
    login.mockResolvedValue({ id: '1' });
    setup();
    await userEvent.type(screen.getByLabelText('Email'), 'qa@bugtrack.demo');
    await userEvent.type(screen.getByLabelText('Password'), 'Demo@12345');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(login).toHaveBeenCalledWith(expect.objectContaining({ email: 'qa@bugtrack.demo', password: 'Demo@12345' })));
  });
  test('shows the server error message on failed sign-in', async () => {
    const err = Object.assign(new Error('Request failed'), { userMessage: 'Incorrect email or password' });
    login.mockImplementationOnce(() => new Promise((_, reject) => { setTimeout(() => reject(err), 0); }));
    setup();
    await userEvent.type(screen.getByLabelText('Email'), 'qa@bugtrack.demo');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  });
  test('password visibility toggle', async () => {
    setup();
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByLabelText('Show password'));
    expect(input).toHaveAttribute('type', 'text');
  });
});
