import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/projectService', () => ({
  projectService: {
    list: vi.fn().mockResolvedValue({ items: [{ _id: 'p1', name: 'Payments', projectKey: 'PAY', status: 'Active' }] }),
    members: vi.fn().mockResolvedValue({ owner: { _id: 'u1', name: 'Pia' }, members: [] }),
  },
}));
vi.mock('../services/issueService', () => ({ issueService: { duplicates: vi.fn().mockResolvedValue({ suggestions: [] }), suggestPriority: vi.fn() } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'qa', name: 'Quin' } }) }));

import IssueForm from '../components/issues/IssueForm';
import { StatusBadge, PriorityBadge } from '../components/common/Badges';
import ErrorStateWrapper from './helpers/ErrorHarness';

const renderForm = (onSubmit = vi.fn()) => render(<MemoryRouter><IssueForm onSubmit={onSubmit} formId="f" /><button type="submit" form="f">Save</button></MemoryRouter>);

describe('Issue form validation', () => {
  it('requires a project and a title of at least 3 characters', async () => {
    const onSubmit = vi.fn(); renderForm(onSubmit);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a project')).toBeInTheDocument();
    expect(screen.getByText('Title must be at least 3 characters')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('rejects negative effort and submits valid data with parsed labels', async () => {
    const onSubmit = vi.fn().mockResolvedValue(); renderForm(onSubmit);
    await waitFor(() => expect(screen.getByRole('option', { name: /PAY/ })).toBeInTheDocument());
    await userEvent.selectOptions(screen.getByLabelText('Project *'), 'p1');
    await userEvent.type(screen.getByLabelText('Title *'), 'Checkout button does nothing');
    await userEvent.type(screen.getByLabelText('Estimated effort (hours)'), '-2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Cannot be negative')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Estimated effort (hours)'));
    await userEvent.type(screen.getByLabelText('Estimated effort (hours)'), '4');
    await userEvent.type(screen.getByLabelText('Labels'), 'regression, urgent');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ project: 'p1', title: 'Checkout button does nothing', priority: 'Medium', estimatedEffort: 4, labels: ['regression', 'urgent'] });
  });
  it('shows a backend error returned by onSubmit', async () => {
    renderForm(vi.fn().mockRejectedValue({ userMessage: 'Priority must be one of: Critical, High, Medium, Low' }));
    await waitFor(() => expect(screen.getByRole('option', { name: /PAY/ })).toBeInTheDocument());
    await userEvent.selectOptions(screen.getByLabelText('Project *'), 'p1');
    await userEvent.type(screen.getByLabelText('Title *'), 'Valid title here');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Priority must be one of');
  });
});

describe('Status and priority display', () => {
  it('renders readable labels', () => {
    render(<><StatusBadge status="In Review" /><PriorityBadge priority="Critical" /></>);
    expect(screen.getByText('In Review')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });
});

describe('Error states', () => {
  it('shows the message and retries', async () => {
    const retry = vi.fn(); render(<ErrorStateWrapper onRetry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(retry).toHaveBeenCalled();
  });
});
