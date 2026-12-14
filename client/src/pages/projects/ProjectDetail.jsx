import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Pencil, Archive, ArchiveRestore, Trash2, Plus, UserPlus, X } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { projectService } from '../../services/projectService';
import { issueService } from '../../services/issueService';
import { analyticsService, userService, activityService } from '../../services/resources';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { can, ROLE_LABELS } from '../../constants';
import { Async, LoadingState } from '../../components/common/States';
import Tabs from '../../components/common/Tabs';
import StatCard from '../../components/common/StatCard';
import ChartCard from '../../components/common/ChartCard';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable from '../../components/tables/DataTable';
import Pagination from '../../components/common/Pagination';
import ActivityItem from '../../components/common/ActivityItem';
import { StatusBadge, PriorityBadge, ProjectStatusBadge, TypeBadge } from '../../components/common/Badges';
import IssueFilters from '../../components/issues/IssueFilters';
import IssueModal from '../../components/issues/IssueModal';
import ProjectModal from '../../components/projects/ProjectModal';
import { PriorityDonut, StatusDonut, CreatedResolvedChart } from '../../components/charts/Charts';
import { SprintsPanel } from '../sprints/Sprints';
import { ReleasesPanel } from '../releases/Releases';
import { cleanParams, fmtDate, errMsg } from '../../utils/format';

const TABS = ['overview', 'issues', 'members', 'sprints', 'releases', 'activity'];

export default function ProjectDetail() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); const { user } = useAuth();
  const [sp, setSp] = useSearchParams(); const tab = TABS.includes(sp.get('tab')) ? sp.get('tab') : 'overview';
  const { data, loading, error, reload } = useFetch(() => projectService.get(id), [id]);
  const [edit, setEdit] = useState(false); const [del, setDel] = useState(false); const [archive, setArchive] = useState(false);
  const p = data && data.project;
  const manage = can(user, 'project:manage');
  const setTab = (t) => setSp({ tab: t });

  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {p && <>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><p className="text-xs font-semibold text-stone">{p.projectKey}</p><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-extrabold">{p.name}</h1><ProjectStatusBadge status={p.status} /></div>{p.description && <p className="mt-1.5 max-w-3xl text-sm text-stone">{p.description}</p>}</div>
          {manage && <div className="flex flex-wrap gap-2">
            <button className="btn-secondary btn-sm" onClick={() => setEdit(true)}><Pencil size={14} />Edit</button>
            <button className="btn-secondary btn-sm" onClick={() => setArchive(true)}>{p.status === 'Archived' ? <><ArchiveRestore size={14} />Restore</> : <><Archive size={14} />Archive</>}</button>
            {can(user, 'project:delete') && <button className="btn-secondary btn-sm text-danger" onClick={() => setDel(true)}><Trash2 size={14} />Delete</button>}
          </div>}
        </div>
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'issues', label: 'Issues', count: p.stats.totalIssues }, { value: 'members', label: 'Members', count: p.members.length }, { value: 'sprints', label: 'Sprints' }, { value: 'releases', label: 'Releases' }, { value: 'activity', label: 'Activity' }]} />
        {tab === 'overview' && <Overview project={p} />}
        {tab === 'issues' && <ProjectIssues project={p} onChanged={reload} />}
        {tab === 'members' && <Members project={p} manage={manage} onChanged={reload} />}
        {tab === 'sprints' && <SprintsPanel projectId={p._id} />}
        {tab === 'releases' && <ReleasesPanel projectId={p._id} />}
        {tab === 'activity' && <ProjectActivity id={p._id} />}
        <ProjectModal open={edit} project={p} onClose={() => setEdit(false)} onSaved={reload} />
        <ConfirmDialog open={archive} title={p.status === 'Archived' ? 'Restore project?' : 'Archive project?'} message={p.status === 'Archived' ? 'The project becomes editable again and returns to Planning.' : 'Archived projects become read-only. You can restore them later.'} confirmLabel={p.status === 'Archived' ? 'Restore' : 'Archive'} onClose={() => setArchive(false)}
          onConfirm={async () => { try { await projectService.update(p._id, { status: p.status === 'Archived' ? 'Planning' : 'Archived' }); toast.success('Project updated'); reload(); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
        <ConfirmDialog open={del} danger title="Delete project permanently?" confirmLabel="Delete project" requireText={p.projectKey} onClose={() => setDel(false)}
          message={`This removes ${p.name} together with its ${p.stats.totalIssues} issue(s), comments, sprints, releases and discussions. Projects must be archived first. This cannot be undone.`}
          onConfirm={async (typed) => { try { await projectService.remove(p._id, typed); toast.success('Project deleted'); nav('/projects'); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
      </>}
    </Async>
  );
}

function Overview({ project: p }) {
  const a = useFetch(() => analyticsService.issues({ project: p._id, days: 90 }), [p._id]);
  const o = useFetch(() => analyticsService.overview({ project: p._id, days: 90 }), [p._id]);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Progress" value={`${p.progress}%`} hint={`${p.stats.completedIssues} of ${p.stats.totalIssues} issues done`} />
        <StatCard label="Open issues" value={p.stats.openIssues} hint="not resolved yet" />
        <StatCard label="Critical open" value={p.stats.criticalOpen} tone={p.stats.criticalOpen ? 'text-danger' : 'text-charcoal'} hint="need attention" />
        <StatCard label="Avg resolution" value={o.data && o.data.avgResolution.hours != null ? `${o.data.avgResolution.hours}h` : '—'} hint="last 90 days" />
      </div>
      <div className="card card-pad grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div><p className="text-xs text-stone">Project manager</p><p className="mt-1 flex items-center gap-2 font-medium"><Avatar user={p.owner} size="xs" />{p.owner.name}</p></div>
        <div><p className="text-xs text-stone">Start date</p><p className="mt-1 font-medium">{fmtDate(p.startDate)}</p></div>
        <div><p className="text-xs text-stone">Deadline</p><p className="mt-1 font-medium">{fmtDate(p.endDate)}</p></div>
        <div><p className="text-xs text-stone">Priority</p><p className="mt-1"><PriorityBadge priority={p.priority} /></p></div>
      </div>
      {!a.data ? <LoadingState /> : (
        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard title="Created vs resolved" subtitle="Last 90 days" className="lg:col-span-1"><CreatedResolvedChart data={a.data.createdVsResolved.series} /></ChartCard>
          <ChartCard title="By priority"><PriorityDonut data={a.data.byPriority} /></ChartCard>
          <ChartCard title="By status"><StatusDonut data={a.data.byStatus} /></ChartCard>
        </div>
      )}
    </div>
  );
}

function ProjectIssues({ project, onChanged }) {
  const nav = useNavigate(); const { user } = useAuth();
  const [filters, setFilters] = useState({}); const [page, setPage] = useState(1); const [showNew, setShowNew] = useState(false);
  const dq = useDebounce(filters.q || '', 300);
  const query = cleanParams({ ...filters, q: dq, project: project._id, page, limit: 10 });
  const { data, loading, error, reload } = useFetch(() => issueService.list(query), [JSON.stringify(query)]);
  const columns = [
    { key: 'issueKey', header: 'ID', render: (i) => <span className="font-medium">{i.issueKey}</span> },
    { key: 'title', header: 'Title', render: (i) => <span className="block max-w-sm truncate">{i.title}</span> },
    { key: 'type', header: 'Type', render: (i) => <TypeBadge type={i.type} /> },
    { key: 'priority', header: 'Priority', render: (i) => <PriorityBadge priority={i.priority} /> },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    { key: 'assignee', header: 'Assignee', render: (i) => (i.assignee ? <span className="flex items-center gap-2"><Avatar user={i.assignee} size="xs" />{i.assignee.name}</span> : <span className="text-stone">—</span>) },
  ];
  return (
    <>
      <IssueFilters filters={filters} onChange={(f) => { setFilters(f); setPage(1); }} showProject={false} saved={false}
        extra={can(user, 'issue:create') && <button className="btn-primary btn-sm ml-auto" onClick={() => setShowNew(true)}><Plus size={14} />New issue</button>} />
      <div className="card overflow-hidden">
        <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No issues in this project', message: 'Report a bug or add a task to get started.' }}>
          {data && <><DataTable columns={columns} rows={data.items} onRowClick={(i) => nav(`/issues/${i._id}`)} /><Pagination pagination={data.pagination} onChange={setPage} /></>}
        </Async>
      </div>
      <IssueModal open={showNew} onClose={() => setShowNew(false)} defaultProject={project._id} onSaved={() => { reload(); onChanged(); }} />
    </>
  );
}

function Members({ project, manage, onChanged }) {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => projectService.members(project._id), [project._id]);
  const [adding, setAdding] = useState(false); const [candidates, setCandidates] = useState([]); const [pick, setPick] = useState([]);
  useEffect(() => { if (adding) userService.list({ isActive: 'true', limit: 200 }).then((d) => setCandidates(d.items)).catch(() => {}); }, [adding]);
  const existing = new Set(project.members.map((m) => m._id));
  const add = async () => { try { await projectService.addMembers(project._id, pick); toast.success('Members added'); setAdding(false); setPick([]); reload(); onChanged(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async (m) => { if (!window.confirm(`Remove ${m.name} from this project?`)) return; try { await projectService.removeMember(project._id, m._id); toast.success('Member removed'); reload(); onChanged(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <>
      {manage && <div className="mb-4 flex justify-end"><button className="btn-primary btn-sm" onClick={() => setAdding(true)}><UserPlus size={14} />Add members</button></div>}
      <div className="card overflow-hidden">
        <Async loading={loading} error={error} onRetry={reload}>
          {data && <DataTable rows={data.members} columns={[
            { key: 'name', header: 'Member', render: (m) => <span className="flex items-center gap-3"><Avatar user={m} size="sm" /><span><span className="block font-medium">{m.name}{m._id === data.owner._id && <span className="ml-2 text-xs text-gold">Manager</span>}</span><span className="text-xs text-stone">{m.email}</span></span></span> },
            { key: 'role', header: 'Role', render: (m) => ROLE_LABELS[m.role] },
            { key: 'open', header: 'Open issues', render: (m) => m.openIssues },
            { key: 'done', header: 'Completed', render: (m) => m.completedIssues },
            ...(manage ? [{ key: 'x', header: '', render: (m) => m._id !== data.owner._id && <button className="text-stone hover:text-danger" aria-label={`Remove ${m.name}`} onClick={() => remove(m)}><X size={16} /></button> }] : []),
          ]} />}
        </Async>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Add project members" size="sm" footer={<><button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button><button className="btn-primary" disabled={!pick.length} onClick={add}>Add {pick.length || ''}</button></>}>
        <ul className="divide-y divide-line/70">{candidates.filter((u) => !existing.has(u.id)).map((u) => (
          <li key={u.id}><label className="flex cursor-pointer items-center gap-3 py-2"><input type="checkbox" checked={pick.includes(u.id)} onChange={() => setPick((s) => (s.includes(u.id) ? s.filter((x) => x !== u.id) : [...s, u.id]))} /><Avatar user={u} size="sm" /><span className="flex-1 text-sm">{u.name}<span className="block text-xs text-stone">{ROLE_LABELS[u.role]}</span></span></label></li>))}</ul>
        {candidates.length > 0 && !candidates.some((u) => !existing.has(u.id)) && <p className="text-sm text-stone">Everyone in the organisation is already a member.</p>}
      </Modal>
    </>
  );
}

function ProjectActivity({ id }) {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => activityService.list({ project: id, page, limit: 20 }), [id, page]);
  return (
    <div className="card"><Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No activity yet' }}>
      {data && <><ul className="divide-y divide-line/60 px-5">{data.items.map((a) => <ActivityItem key={a._id} item={a} />)}</ul><Pagination pagination={data.pagination} onChange={setPage} /></>}
    </Async></div>
  );
}
