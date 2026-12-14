import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

// Recharts needs layout in a browser; stub the charts so this test checks Dashboard wiring only.
vi.mock('../components/charts/Charts', () => {
  const Stub = ({ data }) => <div data-testid="chart">{Array.isArray(data) ? `${data.length} points` : 'chart'}</div>;
  return { CreatedResolvedChart: Stub, MonthlyChart: Stub, PriorityDonut: Stub, StatusDonut: Stub, HBarChart: Stub, WorkloadChart: Stub, TrendLine: Stub };
});
vi.mock('../services/dashboardService', () => ({
  dashboardService: {
    overview: vi.fn(),
    trends: vi.fn().mockResolvedValue({ createdVsResolved: { unit: 'day', series: [{ date: '2026-12-01', created: 1, resolved: 0 }] }, monthly: [], byPriority: [], byStatus: [], projectCompletion: [], resolutionTrend: [] }),
    workload: vi.fn().mockResolvedValue({ items: [] }),
  },
}));
import { dashboardService } from '../services/dashboardService';
import Dashboard from '../pages/dashboard/Dashboard';

const data = {
  kpis: { totalProjects: 3, activeProjects: 2, totalIssues: 24, openIssues: 7, inProgress: 6, inReview: 1, resolved: 9, critical: 4, overdue: 2, trends: { created: 50, resolved: null, createdInRange: 12, resolvedInRange: 6 } },
  myAssignedIssues: [{ _id: 'i1', issueKey: 'BT-001', title: 'Checkout crash', priority: 'High', status: 'Open', project: { name: 'Atlas', projectKey: 'ATL' } }],
  upcomingDeadlines: [], criticalAlerts: [], overdueTasks: [], recentProjects: [], recentActivity: [],
};

describe('Dashboard', () => {
  it('renders KPIs from the API and lists assigned issues', async () => {
    dashboardService.overview.mockResolvedValue(data);
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByText('Total issues')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('Critical open').closest('div').parentElement).toHaveTextContent('4');
    expect(await screen.findByText('Checkout crash')).toBeInTheDocument();
    expect(screen.getByText('No deadlines in the next 7 days')).toBeInTheDocument();
  });
  it('shows an error state with retry when the API fails', async () => {
    dashboardService.overview.mockRejectedValue({ userMessage: 'Cannot reach the server.', message: 'x' });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
