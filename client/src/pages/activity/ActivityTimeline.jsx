import { useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { activityService } from '../../services/resources';
import { projectService } from '../../services/projectService';
import PageHeader from '../../components/common/PageHeader';
import FilterSelect from '../../components/common/Select2';
import Pagination from '../../components/common/Pagination';
import Avatar from '../../components/common/Avatar';
import { Async } from '../../components/common/States';
import { useAuth } from '../../context/AuthContext';
import { fmtDateTime } from '../../utils/format';

const GROUPS = [{ value: 'issue.', label: 'Issues' }, { value: 'project.', label: 'Projects' }, { value: 'sprint.', label: 'Sprints' }, { value: 'release.', label: 'Releases' }, { value: 'comment.', label: 'Comments' }, { value: 'user.', label: 'User management' }, { value: 'auth.', label: 'Sign-ins' }];

export default function ActivityTimeline() {
  const { user } = useAuth();
  const [project, setProject] = useState(''); const [action, setAction] = useState(''); const [page, setPage] = useState(1);
  const projects = useFetch(() => projectService.list({ limit: 100 }), []);
  const { data, loading, error, reload } = useFetch(() => activityService.list({ project: project || undefined, action: action || undefined, page, limit: 25 }), [project, action, page]);
  return (
    <>
      <PageHeader title="Activity timeline" description={user.role === 'admin' ? 'Full audit trail for the organisation. Records are append-only and cannot be edited.' : 'Recent events across the projects you belong to.'}
        actions={<><FilterSelect label="All projects" value={project} onChange={(v) => { setProject(v); setPage(1); }} options={(projects.data ? projects.data.items : []).map((p) => ({ value: p._id, label: p.name }))} />
          <FilterSelect label="All events" value={action} onChange={(v) => { setAction(v); setPage(1); }} options={user.role === 'admin' ? GROUPS : GROUPS.filter((g) => !['user.', 'auth.'].includes(g.value))} /></>} />
      <div className="card overflow-hidden"><Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No activity recorded', message: 'Events appear here as your team works.' }}>
        {data && <><ol className="relative px-5 py-2">{data.items.map((a) => (
          <li key={a._id} className="relative flex gap-4 border-b border-line/60 py-3.5 last:border-0">
            <Avatar user={a.actor || { name: 'System' }} size="md" />
            <div className="min-w-0 flex-1"><p className="text-sm"><span className="font-semibold">{a.actor ? a.actor.name : 'System'}</span> <span className="text-charcoal">{a.summary || a.action}</span></p>
              <p className="mt-0.5 text-xs text-stone">{fmtDateTime(a.createdAt)} · {a.action}{a.project ? ` · ${a.project.projectKey}` : ''}</p>
              {a.changes && a.changes.status && <p className="mt-1 text-xs text-charcoal">Status: {a.changes.status.from} → <strong>{a.changes.status.to}</strong></p>}
              {a.changes && a.changes.priority && <p className="mt-1 text-xs text-charcoal">Priority: {a.changes.priority.from} → <strong>{a.changes.priority.to}</strong></p>}</div>
          </li>))}</ol><Pagination pagination={data.pagination} onChange={setPage} /></>}
      </Async></div>
    </>
  );
}
