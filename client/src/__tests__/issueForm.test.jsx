import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import IssueForm, { issueSchema } from '../components/issues/IssueForm';
import { StatusBadge, PriorityBadge } from '../components/common/Badges';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'qa' } }) }));
vi.mock('../services/projectService', () => ({ projectService: { list: vi.fn().mockResolvedValue({ items: [{ _id: 'p1', projectKey: 'PAY', name: 'Payments', status: 'Active' }] }), members: vi.fn().mockResolvedValue({ owner: { _id: 'o1', name: 'Owner' }, members: [] }) } }));
vi.mock('../services/issueService', () => ({ issueService: { duplicates: vi.fn().mockResolvedValue({ suggestions: [] }), suggestPriority: vi.fn() } }));

describe('Issue form', () => {
  test('blocks submission and explains what is missing', async () => {
    const onSubmit = vi.fn();
    render(<MemoryRouter><IssueForm onSubmit={onSubmit} /><button type="submit" form="issue-form">Save</button></MemoryRouter>);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a project')).toBeInTheDocument();
    expect(screen.getByText('Title must be at least 3 characters')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  test('submits a valid bug report with parsed labels', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<MemoryRouter><IssueForm onSubmit={onSubmit} /><button type="submit" form="issue-form">Save</button></MemoryRouter>);
    await screen.findByRole('option', { name: /PAY/ });
    await userEvent.selectOptions(screen.getByLabelText(/Project/), 'p1');
    await userEvent.type(screen.getByLabelText(/Title/), 'Checkout button does nothing');
    await userEvent.selectOptions(screen.getByLabelText(/Priority/), 'High');
    await userEvent.type(screen.getByLabelText('Labels'), 'regression, mobile');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ project: 'p1', title: 'Checkout button does nothing', priority: 'High', labels: ['regression', 'mobile'], type: 'Bug' });
  });
  test('schema rejects invalid priority and negative effort', () => {
    const base = { project: 'p1', title: 'Valid title', type: 'Bug', priority: 'High' };
    expect(issueSchema.safeParse({ ...base, priority: 'Urgent' }).success).toBe(false);
    expect(issueSchema.safeParse({ ...base, estimatedEffort: -2 }).success).toBe(false);
    expect(issueSchema.safeParse(base).success).toBe(true);
  });
});

describe('Badges', () => {
  test('render the status and priority text', () => {
    render(<><StatusBadge status="In Review" /><PriorityBadge priority="Critical" /></>);
    expect(screen.getByText('In Review')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });
});
