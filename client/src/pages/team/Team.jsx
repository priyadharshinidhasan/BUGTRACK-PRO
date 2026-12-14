import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { userService, analyticsService, activityService } from '../../services/resources';
import PageHeader from '../../components/common/PageHeader';
import SearchBar from '../../components/common/SearchBar';
import FilterSelect from '../../components/common/Select2';
import DataTable from '../../components/tables/DataTable';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
import ChartCard from '../../components/common/ChartCard';
import ActivityItem from '../../components/common/ActivityItem';
import { Pill, StatusBadge, PriorityBadge } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import { WorkloadChart } from '../../components/charts/Charts';
import { ROLE_LABELS } from '../../constants';
import { fmtDate } from '../../utils/format';
import { Link } from 'react-router-dom';

export default function Team() {
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || ''); const [role, setRole] = useState(''); const [active, setActive] = useState('true'); const [open, setOpen] = useState(null);
  const dq = useDebounce(q, 300);
  const { data, loading, error, reload } = useFetch(() => userService.list({ q: dq || undefined, role: role || undefined, isActive: active || undefined, limit: 100 }), [dq, role, active]);
  const wl = useFetch(() => analyticsService.workload(), []);
  const load = new Map((wl.data ? wl.data.items : []).map((w) => [String(w.userId), w.load]));
  const columns = [
    { key: 'name', header: 'Member', render: (u) => <span className="flex items-center gap-3"><Avatar user={u} size="md" /><span><span className="block font-medium">{u.name}</span><span className="text-xs text-stone">{u.email}</span></span></span> },
    { key: 'role', header: 'Role', render: (u) => ROLE_LABELS[u.role] },
    { key: 'isActive', header: 'Status', render: (u) => <Pill tone={u.isActive ? '#4F7F5E' : '#898B84'}>{u.isActive ? 'Active' : 'Deactivated'}</Pill> },
    { key: 'projects', header: 'Projects', render: (u) => (u.projects.length ? u.projects.map((p) => p.projectKey).join(', ') : <span className="text-stone">None</span>) },
    { key: 'open', header: 'Open', render: (u) => <span className="inline-flex items-center gap-1.5">{u.openIssues}{load.get(String(u.id)) === 'high' && <span title="Workload is well above the team average" className="text-warn"><AlertTriangle size={14} /></span>}</span> },
    { key: 'done', header: 'Completed', render: (u) => u.completedIssues },
  ];
  return (
    <>
      <PageHeader title="Team members" description="Who is on the team, what they are working on and how balanced the load is." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBar className="w-full sm:w-64" value={q} onChange={setQ} placeholder="Search by name or email" />
        <FilterSelect label="Any role" value={role} onChange={setRole} options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))} />
        <FilterSelect label="Any status" value={active} onChange={setActive} options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Deactivated' }]} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2"><Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No members match' }}>{data && <DataTable columns={columns} rows={data.items} rowKey={(u) => u.id} onRowClick={(u) => setOpen(u.id)} />}</Async></div>
        <ChartCard title="Workload balance" subtitle="Open issues per person. A warning marks loads well above the team average; reassigning is always your call." height={300}>{wl.data ? <WorkloadChart data={wl.data.items} /> : null}</ChartCard>
      </div>
      <MemberModal id={open} onClose={() => setOpen(null)} />
    </>
  );
}

function MemberModal({ id, onClose }) {
  const { data } = useFetch(() => userService.get(id), [id], { enabled: Boolean(id) });
  const act = useFetch(() => activityService.list({ actor: id, limit: 6 }), [id], { enabled: Boolean(id) });
  const u = data && data.user;
  return (
    <Modal open={Boolean(id)} onClose={onClose} size="lg" title={u ? u.name : 'Member'}>
      {!u ? <p className="text-sm text-stone">Loading…</p> : (
        <div className="space-y-5">
          <div className="flex items-center gap-4"><Avatar user={u} size="lg" /><div><p className="text-sm text-stone">{u.email}</p><p className="mt-1 flex gap-2"><Pill>{ROLE_LABELS[u.role]}</Pill><Pill tone={u.isActive ? '#4F7F5E' : '#898B84'}>{u.isActive ? 'Active' : 'Deactivated'}</Pill></p><p className="mt-1 text-xs text-stone">Last sign-in {u.lastLoginAt ? fmtDate(u.lastLoginAt) : 'never'}</p></div></div>
          <div className="grid grid-cols-3 gap-3 text-center">{[['Open', u.openIssues], ['Completed', u.completedIssues], ['Projects', u.projects.length]].map(([l, v]) => <div key={l} className="rounded border border-line bg-ivory/60 py-3"><p className="font-display text-2xl font-extrabold">{v}</p><p className="text-xs text-stone">{l}</p></div>)}</div>
          <div><h4 className="mb-2 text-sm font-bold">Assigned projects</h4><div className="flex flex-wrap gap-2">{u.projects.map((p) => <Link key={p._id} to={`/projects/${p._id}`} className="badge border-line bg-white hover:border-gold">{p.projectKey} · {p.name}</Link>)}{!u.projects.length && <span className="text-sm text-stone">Not on any project.</span>}</div></div>
          <div><h4 className="mb-2 text-sm font-bold">Recent assigned issues</h4>{u.recentIssues.length ? <ul className="divide-y divide-line/70">{u.recentIssues.map((i) => <li key={i._id} className="flex items-center gap-3 py-2 text-sm"><Link className="link" to={`/issues/${i._id}`}>{i.issueKey}</Link><span className="flex-1 truncate">{i.title}</span><PriorityBadge priority={i.priority} /><StatusBadge status={i.status} /></li>)}</ul> : <p className="text-sm text-stone">No assigned issues.</p>}</div>
          <div><h4 className="mb-1 text-sm font-bold">Recent activity</h4>{act.data && act.data.items.length ? <ul className="divide-y divide-line/60">{act.data.items.map((a) => <ActivityItem key={a._id} item={a} />)}</ul> : <p className="text-sm text-stone">No visible activity.</p>}</div>
        </div>
      )}
    </Modal>
  );
}
