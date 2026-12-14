import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, LayoutGrid, Rows3, CalendarClock } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { projectService } from '../../services/projectService';
import PageHeader from '../../components/common/PageHeader';
import SearchBar from '../../components/common/SearchBar';
import FilterSelect from '../../components/common/Select2';
import DataTable from '../../components/tables/DataTable';
import Pagination from '../../components/common/Pagination';
import Avatar from '../../components/common/Avatar';
import { ProjectStatusBadge } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import ProjectModal from '../../components/projects/ProjectModal';
import { PROJECT_STATUSES, can } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { fmtDate } from '../../utils/format';

const Progress = ({ value }) => <div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded bg-ivory"><div className="h-full rounded bg-gold" style={{ width: `${value}%` }} /></div><span className="text-xs text-stone">{value}%</span></div>;

export default function ProjectList() {
  const { user } = useAuth(); const nav = useNavigate();
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [sort, setSort] = useState('-updatedAt'); const [page, setPage] = useState(1);
  const [view, setView] = useState('cards'); const [showNew, setShowNew] = useState(false);
  const dq = useDebounce(q, 300);
  const { data, loading, error, reload } = useFetch(() => projectService.list({ q: dq || undefined, status: status || undefined, sort, page, limit: 12 }), [dq, status, sort, page]);
  const columns = [
    { key: 'name', header: 'Project', render: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs text-stone">{p.projectKey}</p></div> },
    { key: 'status', header: 'Status', render: (p) => <ProjectStatusBadge status={p.status} /> },
    { key: 'owner', header: 'Manager', render: (p) => <span className="flex items-center gap-2"><Avatar user={p.owner} size="xs" />{p.owner.name}</span> },
    { key: 'progress', header: 'Progress', render: (p) => <Progress value={p.progress} /> },
    { key: 'open', header: 'Open issues', render: (p) => `${p.stats.openIssues} / ${p.stats.totalIssues}` },
    { key: 'endDate', header: 'Deadline', render: (p) => fmtDate(p.endDate) },
  ];
  return (
    <>
      <PageHeader title="Projects" description="Everything your teams are building, with live progress from issue data."
        actions={can(user, 'project:create') && <button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={16} />New project</button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBar className="w-full sm:w-72" value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search projects" />
        <FilterSelect label="Any status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={PROJECT_STATUSES} />
        <select className="input w-auto py-1.5" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort projects"><option value="-updatedAt">Recently updated</option><option value="name">Name A–Z</option><option value="endDate">Deadline (soonest)</option><option value="-createdAt">Newest</option></select>
        <div className="ml-auto inline-flex overflow-hidden rounded border border-line bg-white" role="group" aria-label="View">
          {[['cards', LayoutGrid, 'Card view'], ['table', Rows3, 'Table view']].map(([v, Icon, l]) => <button key={v} aria-label={l} onClick={() => setView(v)} className={`px-2.5 py-1.5 ${view === v ? 'bg-obsidian text-ivory' : 'hover:bg-ivory'}`}><Icon size={15} /></button>)}
        </div>
      </div>
      <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No projects found', message: q || status ? 'Try clearing your search or filters.' : 'Projects you own or belong to will appear here.', action: can(user, 'project:create') && !q && !status && <button className="btn-primary btn-sm" onClick={() => setShowNew(true)}>Create the first project</button> }}>
        {data && (view === 'table' ? (
          <div className="card overflow-hidden"><DataTable columns={columns} rows={data.items} onRowClick={(p) => nav(`/projects/${p._id}`)} /><Pagination pagination={data.pagination} onChange={setPage} /></div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.items.map((p) => (
                <Link key={p._id} to={`/projects/${p._id}`} className="card card-pad block transition-colors hover:border-gold">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-stone">{p.projectKey}</p><h3 className="truncate text-base font-bold">{p.name}</h3></div><ProjectStatusBadge status={p.status} /></div>
                  <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-stone">{p.description || 'No description yet.'}</p>
                  <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span className="text-stone">Progress</span><span className="font-medium">{p.progress}%</span></div><div className="h-1.5 overflow-hidden rounded bg-ivory"><div className="h-full rounded bg-gold" style={{ width: `${p.progress}%` }} /></div></div>
                  <div className="mt-4 flex items-center justify-between text-xs text-stone">
                    <div className="flex -space-x-1.5">{p.members.slice(0, 4).map((m) => <span key={m._id} className="rounded-full ring-2 ring-white"><Avatar user={m} size="xs" /></span>)}{p.members.length > 4 && <span className="ml-2 self-center">+{p.members.length - 4}</span>}</div>
                    <span className="inline-flex items-center gap-1"><CalendarClock size={12} />{p.endDate ? fmtDate(p.endDate) : 'No deadline'}</span>
                  </div>
                  <p className="mt-3 border-t border-line pt-3 text-xs text-stone">{p.stats.openIssues} open · {p.stats.criticalOpen} critical · {p.stats.totalIssues} total</p>
                </Link>
              ))}
            </div>
            <div className="card mt-4"><Pagination pagination={data.pagination} onChange={setPage} /></div>
          </>
        ))}
      </Async>
      <ProjectModal open={showNew} onClose={() => setShowNew(false)} onSaved={(p) => nav(`/projects/${p._id}`)} />
    </>
  );
}
