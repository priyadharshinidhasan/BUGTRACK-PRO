import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, CheckCheck, Plus, X, Pencil } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import useFetch from '../../hooks/useFetch';
import { sprintService } from '../../services/resources';
import { issueService } from '../../services/issueService';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import ChartCard from '../../components/common/ChartCard';
import DataTable from '../../components/tables/DataTable';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Avatar from '../../components/common/Avatar';
import { Field, Input, Select, Textarea } from '../../components/common/FormField';
import { StatusBadge, PriorityBadge, Pill } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { can } from '../../constants';
import { fmtDate, errMsg, toInputDate } from '../../utils/format';

const TONE = { Planned: '#4F7791', Active: '#4F7F5E', Completed: '#303632' };

export default function SprintDetail() {
  const { id } = useParams(); const { user } = useAuth(); const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => sprintService.get(id), [id]);
  const [adding, setAdding] = useState(false); const [finish, setFinish] = useState(false); const [editing, setEditing] = useState(false);
  const manage = can(user, 'sprint:manage');
  const s = data && data.sprint;
  const run = async (fn, msg) => { try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {s && <>
        <PageHeader title={s.name} description={s.goal || 'No sprint goal set.'} actions={<>
          <Pill tone={TONE[s.status]}>{s.status}</Pill>
          {manage && s.status !== 'Completed' && <button className="btn-secondary btn-sm" onClick={() => setEditing(true)}><Pencil size={14} />Edit</button>}
          {manage && s.status === 'Planned' && <button className="btn-primary btn-sm" onClick={() => run(() => sprintService.start(id), 'Sprint started')}><Play size={14} />Start sprint</button>}
          {manage && s.status === 'Active' && <button className="btn-primary btn-sm" onClick={() => setFinish(true)}><CheckCheck size={14} />Complete sprint</button>}
        </>} />
        <p className="-mt-3 mb-5 text-sm text-stone"><Link className="link" to={`/projects/${s.project._id}`}>{s.project.name}</Link> · {fmtDate(s.startDate)} – {fmtDate(s.endDate)}{s.completedAt ? ` · completed ${fmtDate(s.completedAt)}` : ''}</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label="Total issues" value={data.summary.total} />
          <StatCard label="Completed" value={data.summary.completed} tone="text-success" />
          <StatCard label="Remaining" value={data.summary.remaining} />
          <StatCard label="Completion" value={`${data.summary.percent}%`} />
          <StatCard label="Effort left" value={`${data.summary.effortRemaining}h`} hint={`of ${data.summary.effortTotal}h estimated`} />
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <ChartCard className="lg:col-span-2" title="Burndown" subtitle={data.burndown.note}>
            {data.burndown.series.length ? (
              <ResponsiveContainer width="100%" height="100%"><LineChart data={data.burndown.series} margin={{ left: -18, right: 8 }}><CartesianGrid stroke="#E4DFD3" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} tick={{ fontSize: 11, fill: '#898B84' }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#898B84' }} tickLine={false} axisLine={false} /><Tooltip contentStyle={{ border: '1px solid #E4DFD3', borderRadius: 6, fontSize: 12 }} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="ideal" name="Ideal" stroke="#898B84" strokeDasharray="5 4" dot={false} strokeWidth={1.5} /><Line type="monotone" dataKey="remaining" name="Remaining" stroke="#C5A46D" strokeWidth={2.5} dot={data.burndown.series.length < 20} /></LineChart></ResponsiveContainer>
            ) : <div className="flex h-full items-center justify-center text-sm text-stone">Burndown starts when the sprint is started.</div>}
          </ChartCard>
          <section className="card card-pad"><h3 className="mb-3 text-sm font-bold">Team workload</h3>
            {!data.teamWorkload.length ? <p className="text-sm text-stone">No issues in this sprint.</p> : <ul className="space-y-3">{data.teamWorkload.map((w) => (
              <li key={w.user ? w.user._id : 'none'}><div className="mb-1 flex items-center justify-between text-sm"><span className="flex items-center gap-2">{w.user ? <Avatar user={w.user} size="xs" /> : null}{w.user ? w.user.name : 'Unassigned'}</span><span className="text-xs text-stone">{w.done}/{w.total}</span></div><div className="h-1.5 overflow-hidden rounded bg-ivory"><div className="h-full rounded bg-charcoal" style={{ width: `${(w.done / w.total) * 100}%` }} /></div></li>))}</ul>}
            {s.members.length > 0 && <div className="mt-5 border-t border-line pt-3"><p className="mb-2 text-xs text-stone">Sprint members</p><div className="flex flex-wrap gap-2">{s.members.map((m) => <Avatar key={m._id} user={m} size="sm" />)}</div></div>}
          </section>
        </div>
        <section className="card mt-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Sprint backlog</h3>{manage && s.status !== 'Completed' && <button className="btn-secondary btn-sm" onClick={() => setAdding(true)}><Plus size={14} />Add issues</button>}</div>
          {!data.issues.length ? <p className="p-8 text-center text-sm text-stone">The backlog is empty. Add issues to plan this sprint.</p> : (
            <DataTable rows={data.issues} columns={[
              { key: 'k', header: 'ID', render: (i) => <Link className="link" to={`/issues/${i._id}`}>{i.issueKey}</Link> },
              { key: 't', header: 'Title', render: (i) => <span className="block max-w-md truncate">{i.title}</span> },
              { key: 'p', header: 'Priority', render: (i) => <PriorityBadge priority={i.priority} /> },
              { key: 's', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
              { key: 'a', header: 'Assignee', render: (i) => (i.assignee ? <span className="flex items-center gap-2"><Avatar user={i.assignee} size="xs" />{i.assignee.name}</span> : '—') },
              ...(manage && s.status !== 'Completed' ? [{ key: 'x', header: '', render: (i) => <button className="text-stone hover:text-danger" aria-label={`Remove ${i.issueKey}`} onClick={() => run(() => sprintService.issues(id, { remove: [i._id] }), 'Removed from sprint')}><X size={15} /></button> }] : []),
            ]} />)}
        </section>
        <AddIssues open={adding} onClose={() => setAdding(false)} sprint={s} onAdded={reload} />
        <EditSprint open={editing} onClose={() => setEditing(false)} sprint={s} onSaved={reload} />
        <FinishModal open={finish} onClose={() => setFinish(false)} sprint={s} remaining={data.summary.remaining} onDone={reload} />
      </>}
    </Async>
  );
}

function AddIssues({ open, onClose, sprint, onAdded }) {
  const toast = useToast(); const [pick, setPick] = useState([]);
  const { data } = useFetch(() => issueService.list({ project: sprint.project._id, limit: 100, status: 'Open,In Progress,In Review', sort: '-createdAt' }), [open], { enabled: open });
  const add = async () => { try { const r = await sprintService.issues(sprint._id, { add: pick }); toast[r.failed.length ? 'error' : 'success'](r.failed.length ? r.failed[0].message : `${r.added.length} issue(s) added`); setPick([]); onClose(); onAdded(); } catch (e) { toast.error(errMsg(e)); } };
  const items = (data ? data.items : []).filter((i) => !i.sprint || i.sprint._id !== sprint._id);
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Add issues to sprint" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!pick.length} onClick={add}>Add {pick.length || ''} issue{pick.length === 1 ? '' : 's'}</button></>}>
      <p className="mb-3 text-xs text-stone">Issues already planned in another sprint will move here.</p>
      <ul className="divide-y divide-line/70">{items.map((i) => (
        <li key={i._id}><label className="flex cursor-pointer items-center gap-3 py-2.5"><input type="checkbox" checked={pick.includes(i._id)} onChange={() => setPick((s) => (s.includes(i._id) ? s.filter((x) => x !== i._id) : [...s, i._id]))} /><span className="w-16 text-xs font-medium">{i.issueKey}</span><span className="min-w-0 flex-1 truncate text-sm">{i.title}</span>{i.sprint && <span className="text-xs text-stone">in {i.sprint.name}</span>}<PriorityBadge priority={i.priority} /></label></li>))}</ul>
      {data && !items.length && <p className="py-6 text-center text-sm text-stone">No open issues are available for this project.</p>}
    </Modal>
  );
}
function EditSprint({ open, onClose, sprint, onSaved }) {
  const toast = useToast(); const [f, setF] = useState({}); const [err, setErr] = useState('');
  useEffect(() => { if (open) { setErr(''); setF({ name: sprint.name, goal: sprint.goal, startDate: toInputDate(sprint.startDate), endDate: toInputDate(sprint.endDate) }); } }, [open, sprint]);
  const save = async () => { if (f.endDate <= f.startDate) return setErr('The end date must be after the start date.'); try { await sprintService.update(sprint._id, f); toast.success('Sprint updated'); onClose(); onSaved(); } catch (e) { setErr(errMsg(e)); } return null; };
  return (
    <Modal open={open} onClose={onClose} title="Edit sprint" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save}>Save changes</button></>}>
      <div className="space-y-4">{err && <p className="text-sm text-danger" role="alert">{err}</p>}<Field label="Name"><Input value={f.name || ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Goal"><Textarea rows={2} value={f.goal || ''} onChange={(e) => setF({ ...f, goal: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Start"><Input type="date" value={f.startDate || ''} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field><Field label="End"><Input type="date" value={f.endDate || ''} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field></div></div>
    </Modal>
  );
}
function FinishModal({ open, onClose, sprint, remaining, onDone }) {
  const toast = useToast(); const [target, setTarget] = useState('backlog');
  const { data } = useFetch(() => sprintService.list({ project: sprint.project._id }), [open], { enabled: open });
  const others = (data ? data.items : []).filter((x) => x._id !== sprint._id && x.status !== 'Completed');
  return (
    <ConfirmDialog open={open} onClose={onClose} title="Complete sprint?" confirmLabel="Complete sprint" message={remaining ? `${remaining} issue(s) are not done yet. Choose where they should go.` : 'All issues are done. The sprint will be closed and its results recorded.'}
      onConfirm={async () => { try { await sprintService.complete(sprint._id, target); toast.success('Sprint completed'); onDone(); } catch (e) { toast.error(errMsg(e)); throw e; } }}>
      {remaining > 0 && <div className="mt-4"><Field label="Move unfinished issues to"><Select value={target} onChange={(e) => setTarget(e.target.value)}><option value="backlog">Backlog (no sprint)</option>{others.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}</Select></Field></div>}
    </ConfirmDialog>
  );
}
