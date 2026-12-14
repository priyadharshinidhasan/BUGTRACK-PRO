import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

const LABELS = { dashboard: 'Dashboard', workspace: 'My Workspace', notifications: 'Notifications', projects: 'Projects', issues: 'All Issues', kanban: 'Kanban Board', sprints: 'Sprint Management', releases: 'Release Management', team: 'Team Members', discussions: 'Discussions', activity: 'Activity Timeline', analytics: 'Analytics', reports: 'Reports', sla: 'SLA Monitoring', admin: 'Administration', users: 'User Management', settings: 'Settings', profile: 'My Profile' };
const isId = (s) => /^[a-f0-9]{24}$/.test(s);

export default function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const crumbs = parts.map((p, i) => ({ label: isId(p) ? 'Details' : LABELS[p] || p, to: `/${parts.slice(0, i + 1).join('/')}` })).filter((c) => c.to !== '/admin');
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-xs text-stone">
      <Link to="/dashboard" className="hover:text-ink">Home</Link>
      {crumbs.map((c, i) => (
        <span key={c.to} className="flex items-center gap-1"><ChevronRight size={12} />{i === crumbs.length - 1 ? <span className="text-ink">{c.label}</span> : <Link to={c.to} className="hover:text-ink">{c.label}</Link>}</span>
      ))}
    </nav>
  );
}
