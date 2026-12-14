import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Target, CalendarRange } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { sprintService } from '../../services/resources';
import { projectService } from '../../services/projectService';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import { Field, Input, Select, Textarea } from '../../components/common/FormField';
import { Async } from '../../components/common/States';
import FilterSelect from '../../components/common/Select2';
import { Pill } from '../../components/common/Badges';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { can } from '../../constants';
import { fmtDate, errMsg, toInputDate } from '../../utils/format';

const TONE = { Planned: '#4F7791', Active: '#4F7F5E', Completed: '#303632' };

function SprintModal({ open, onClose, projectId, onSaved }) {
  const toast = useToast(); const [projects, setProjects] = useState([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const today = toInputDate(new Date()); const in2w = toInputDate(new Date(Date.now() + 14 * 864e5));
  const [f, setF] = useState({ name: '', goal: '', project: projectId || '', startDate: today, endDate: in2w });
  useEffect(() => { if (open) { setErr(''); setF((s) => ({ ...s, project: projectId || s.project })); projectService.list({ limit: 100 }).then((d) => setProjects(d.items.filter((p) => !['Completed', 'Archived'].includes(p.status)))).catch(() => {}); } }, [open, projectId]);
  const save = async () => {
    if (f.name.trim().length < 2) return setErr('Give the sprint a name.');
    if (!f.project) return setErr('Choose a project.');
    if (f.endDate <= f.startDate) return setErr('The end date must be after the start date.');
    setBusy(true); setErr('');
    try { const d = await sprintService.create({ ...f }); toast.success('Sprint created'); onSaved(d.sprint); onClose(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Create sprint" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Creating…' : 'Create sprint'}</button></>}>
      <div className="space-y-4">
        {err && <p className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">{err}</p>}
        <Field label="Sprint name *"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Sprint 4 - Payments hardening" /></Field>
        {!projectId && <Field label="Project *"><Select value={f.project} onChange={(e) => setF({ ...f, project: e.target.value })}><option value="">Select a project</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.projectKey} · {p.name}</option>)}</Select></Field>}
        <Field label="Sprint goal"><Textarea rows={2} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4"><Field label="Start date"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field><Field label="End date"><Input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field></div>
      </div>
    </Modal>
  );
}

export function SprintsPanel({ projectId }) {
  const { user } = useAuth(); const [status, setStatus] = useState(''); const [showNew, setShowNew] = useState(false);
  const { data, loading, error, reload } = useFetch(() => sprintService.list({ ...(projectId ? { project: projectId } : {}), ...(status ? { status } : {}) }), [projectId, status]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><FilterSelect label="Any status" value={status} onChange={setStatus} options={['Planned', 'Active', 'Completed']} />
        {can(user, 'sprint:manage') && <button className="btn-primary btn-sm ml-auto" onClick={() => setShowNew(true)}><Plus size={14} />New sprint</button>}</div>
      <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ icon: Target, title: 'No sprints yet', message: 'Plan a sprint, add backlog issues and start it when the team is ready.' }}>
        {data && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.items.map((s) => (
          <Link key={s._id} to={`/sprints/${s._id}`} className="card card-pad block transition-colors hover:border-gold">
            <div className="flex items-start justify-between gap-2"><h3 className="font-bold">{s.name}</h3><Pill tone={TONE[s.status]}>{s.status}</Pill></div>
            <p className="mt-0.5 text-xs text-stone">{s.project && s.project.name}</p>
            <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-charcoal">{s.goal || 'No goal set.'}</p>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-stone"><CalendarRange size={12} />{fmtDate(s.startDate)} – {fmtDate(s.endDate)}</p>
            <div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span className="text-stone">{s.completed} of {s.total} done</span><span className="font-medium">{s.percent}%</span></div><div className="h-1.5 overflow-hidden rounded bg-ivory"><div className="h-full rounded bg-gold" style={{ width: `${s.percent}%` }} /></div></div>
          </Link>))}</div>}
      </Async>
      <SprintModal open={showNew} onClose={() => setShowNew(false)} projectId={projectId} onSaved={reload} />
    </>
  );
}

export default function Sprints() {
  return (<><PageHeader title="Sprint management" description="Plan, run and review sprints. Progress comes from the real status of each issue." /><SprintsPanel /></>);
}
