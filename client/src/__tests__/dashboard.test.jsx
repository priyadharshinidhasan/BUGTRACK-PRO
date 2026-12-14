import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import Dashboard from '../pages/dashboard/Dashboard';
import { dashboardService } from '../services/dashboardService';

vi.mock('../services/dashboardService', () => ({ dashboardService: { overview: vi.fn(), trends: vi.fn(), workload: vi.fn() } }));
const kpis = { totalProjects: 3, activeProjects: 2, totalIssues: 24, openIssues: 7, inProgress: 2, inReview: 1, resolved: 14, critical: 2, overdue: 1, trends: { created: 10, resolved: -5, createdInRange: 24, resolvedInRange: 14 } };
const overview = { kpis, myAssignedIssues: [], upcomingDeadlines: [], criticalAlerts: [{ _id: 'i1', issueKey: 'BT-002', title: 'Payment fails', priority: 'Critical', status: 'Open', project: { name: 'Atlas', projectKey: 'ATL' } }], overdueTasks: [], recentProjects: [], recentActivity: [] };
const trends = { createdVsResolved: { unit: 'day', series: [] }, monthly: [], byPriority: [], byStatus: [], projectCompletion: [], resolutionTrend: [] };

describe('Dashboard', () => {
  beforeEach(() => { dashboardService.overview.mockResolvedValue(overview); dashboardService.trends.mockResolvedValue(trends); dashboardService.workload.mockResolvedValue({ items: [] }); });
  test('renders KPI values and lists from the API', async () => {
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByText('Total issues')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('Payment fails')).toBeInTheDocument();
    expect(screen.getAllByText(/No data for this selection yet/).length).toBeGreaterThan(0); // empty chart state, not fake data
  });
  test('shows an error state with retry when the API fails', async () => {
    dashboardService.overview.mockRejectedValue({ userMessage: 'Cannot reach the server.' });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
