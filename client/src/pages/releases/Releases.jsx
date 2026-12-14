import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Rocket } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { releaseService } from '../../services/resources';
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
import { fmtDate, errMsg } from '../../utils/format';

export const READY_TONE = { ready: '#4F7F5E', at_risk: '#B87333', blocked: '#A23B3B', empty: '#898B84' };
const STATUS_TONE = { Planned: '#4F7791', Active: '#C5A46D', Completed: '#303632' };

function ReleaseModal({ open, onClose, projectId, onSaved }) {
  const toast = useToast(); const [projects, setProjects] = useState([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ version: '', name: '', description: '', project: projectId || '', releaseDate: '' });
  useEffect(() => { if (open) { setErr(''); setF((s) => ({ ...s, project: projectId || s.project })); projectService.list({ limit: 100 }).then((d) => setProjects(d.items.filter((p) => p.status !== 'Archived'))).catch(() => {}); } }, [open, projectId]);
  const save = async () => {
    if (!f.version.trim()) return setErr('Enter a version, for example v1.2.0.');
    if (!f.project) return setErr('Choose a project.');
    setBusy(true); setErr('');
    try { const d = await releaseService.create({ ...f, releaseDate: f.releaseDate || null }); toast.success('Release created'); onSaved(d.release); onClose(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
    return null;
  };
  return (
    <Modal open={open} onClose={onClose} title="Create release" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Creating…' : 'Create release'}</button></>}>
      <div className="space-y-4">{err && <p className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">{err}</p>}
        {!projectId && <Field label="Project *"><Select value={f.project} onChange={(e) => setF({ ...f, project: e.target.value })}><option value="">Select a project</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.projectKey} · {p.name}</option>)}</Select></Field>}
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Version *"><Input value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} placeholder="v1.2.0" /></Field><Field label="Target date"><Input type="date" value={f.releaseDate} onChange={(e) => setF({ ...f, releaseDate: e.target.value })} /></Field></div>
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Optional codename" /></Field>
        <Field label="Description"><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field></div>
    </Modal>
  );
}

export function ReleasesPanel({ projectId }) {
  const { user } = useAuth(); const [status, setStatus] = useState(''); const [showNew, setShowNew] = useState(false);
  const { data, loading, error, reload } = useFetch(() => releaseService.list({ ...(projectId ? { project: projectId } : {}), ...(status ? { status } : {}) }), [projectId, status]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><FilterSelect label="Any status" value={status} onChange={setStatus} options={['Planned', 'Active', 'Completed']} />
        {can(user, 'release:manage') && <button className="btn-primary btn-sm ml-auto" onClick={() => setShowNew(true)}><Plus size={14} />New release</button>}</div>
      <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ icon: Rocket, title: 'No releases yet', message: 'Create a release, link the issues it contains and track readiness.' }}>
        {data && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.items.map((r) => (
          <Link key={r._id} to={`/releases/${r._id}`} className="card card-pad block transition-colors hover:border-gold">
            <div className="flex items-start justify-between gap-2"><div><h3 className="text-lg font-extrabold">{r.version}</h3><p className="text-xs text-stone">{r.project && r.project.name}{r.name ? ` · ${r.name}` : ''}</p></div><Pill tone={STATUS_TONE[r.status]}>{r.status}</Pill></div>
            <p className="mt-3 text-sm text-charcoal">Target {fmtDate(r.releaseDate)}</p>
            <div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span className="text-stone">{r.readiness.resolved} of {r.readiness.total} resolved</span><span className="font-medium">{r.readiness.percent}%</span></div><div className="h-1.5 overflow-hidden rounded bg-ivory"><div className="h-full rounded" style={{ width: `${r.readiness.percent}%`, background: READY_TONE[r.readiness.level] }} /></div></div>
            {r.status !== 'Completed' && <p className="mt-3"><Pill tone={READY_TONE[r.readiness.level]}>{r.readiness.label}</Pill></p>}
          </Link>))}</div>}
      </Async>
      <ReleaseModal open={showNew} onClose={() => setShowNew(false)} projectId={projectId} onSaved={reload} />
    </>
  );
}
export default function Releases() { return (<><PageHeader title="Release management" description="Track what ships, what is blocked and whether a release is ready." /><ReleasesPanel /></>); }
