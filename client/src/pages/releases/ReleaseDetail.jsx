import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, X, FileText, CheckCheck, Trash2, Save } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { releaseService } from '../../services/resources';
import { issueService } from '../../services/issueService';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import DataTable from '../../components/tables/DataTable';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Textarea } from '../../components/common/FormField';
import Avatar from '../../components/common/Avatar';
import { StatusBadge, PriorityBadge, Pill } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { can } from '../../constants';
import { fmtDate, errMsg } from '../../utils/format';
import { READY_TONE } from './Releases';

export default function ReleaseDetail() {
  const { id } = useParams(); const nav = useNavigate(); const { user } = useAuth(); const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => releaseService.get(id), [id]);
  const [adding, setAdding] = useState(false); const [completing, setCompleting] = useState(false); const [del, setDel] = useState(false);
  const [notes, setNotes] = useState(''); const manage = can(user, 'release:manage');
  const r = data && data.release;
  useEffect(() => { if (r) setNotes(r.releaseNotes || ''); }, [r && r._id, r && r.releaseNotes]); // eslint-disable-line
  const locked = r && r.status === 'Completed';
  const run = async (fn, msg) => { try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const gen = async () => { try { const d = await releaseService.notes(id, false); setNotes(d.releaseNotes); toast.success('Notes generated from resolved issues. Review and save them.'); } catch (e) { toast.error(errMsg(e)); } };

  const cols = (removable) => [
    { key: 'k', header: 'ID', render: (i) => <Link className="link" to={`/issues/${i._id}`}>{i.issueKey}</Link> },
    { key: 't', header: 'Title', render: (i) => <span className="block max-w-md truncate">{i.title}</span> },
    { key: 'p', header: 'Priority', render: (i) => <PriorityBadge priority={i.priority} /> },
    { key: 's', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    { key: 'a', header: 'Assignee', render: (i) => (i.assignee ? <span className="flex items-center gap-2"><Avatar user={i.assignee} size="xs" />{i.assignee.name}</span> : '—') },
    ...(removable ? [{ key: 'x', header: '', render: (i) => <button aria-label={`Remove ${i.issueKey}`} className="text-stone hover:text-danger" onClick={() => run(() => releaseService.issues(id, { remove: [i._id] }), 'Issue removed')}><X size={15} /></button> }] : []),
  ];
  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {r && <>
        <PageHeader title={`${r.version}${r.name ? ` · ${r.name}` : ''}`} description={r.description || undefined} actions={<>
          <Pill tone={locked ? '#303632' : '#4F7791'}>{r.status}</Pill>
          {manage && !locked && <button className="btn-primary btn-sm" onClick={() => setCompleting(true)}><CheckCheck size={14} />Complete release</button>}
          {manage && !locked && <button className="btn-secondary btn-sm text-danger" onClick={() => setDel(true)}><Trash2 size={14} />Delete</button>}
        </>} />
        <p className="-mt-3 mb-5 text-sm text-stone"><Link className="link" to={`/projects/${r.project._id}`}>{r.project.name}</Link> · Target date {fmtDate(r.releaseDate)}</p>
        <div className="card card-pad mb-5 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ borderLeft: `3px solid ${READY_TONE[data.readiness.level]}` }}>
          <div className="flex-1"><p className="text-xs text-stone">Release readiness</p><p className="mt-0.5 font-display text-lg font-bold">{locked ? 'Released' : data.readiness.label}</p></div>
          <div className="w-full sm:w-64"><div className="mb-1 flex justify-between text-xs"><span className="text-stone">Progress</span><span className="font-medium">{data.readiness.percent}%</span></div><div className="h-2 overflow-hidden rounded bg-ivory"><div className="h-full rounded" style={{ width: `${data.readiness.percent}%`, background: READY_TONE[data.readiness.level] }} /></div></div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Included issues" value={data.readiness.total} /><StatCard label="Resolved" value={data.readiness.resolved} tone="text-success" />
          <StatCard label="Unresolved" value={data.readiness.unresolved} /><StatCard label="Open critical" value={data.readiness.openCritical} tone={data.readiness.openCritical ? 'text-danger' : 'text-charcoal'} />
        </div>
        <section className="card mt-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Unresolved issues ({data.unresolvedIssues.length})</h3>{manage && !locked && <button className="btn-secondary btn-sm" onClick={() => setAdding(true)}><Plus size={14} />Add issues</button>}</div>
          {data.unresolvedIssues.length ? <DataTable rows={data.unresolvedIssues} columns={cols(manage && !locked)} /> : <p className="p-6 text-center text-sm text-stone">{data.readiness.total ? 'Everything linked to this release is resolved.' : 'No issues linked yet. Add the issues that will ship in this release.'}</p>}
        </section>
        <section className="card mt-5 overflow-hidden"><div className="border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Completed issues ({data.completedIssues.length})</h3></div>
          {data.completedIssues.length ? <DataTable rows={data.completedIssues} columns={cols(manage && !locked)} /> : <p className="p-6 text-center text-sm text-stone">Nothing resolved yet.</p>}</section>
        <section className="card mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Release notes</h3>
            {manage && !locked && <div className="flex gap-2"><button className="btn-secondary btn-sm" onClick={gen}><FileText size={14} />Generate from issues</button><button className="btn-primary btn-sm" onClick={() => run(() => releaseService.update(id, { releaseNotes: notes }), 'Release notes saved')}><Save size={14} />Save notes</button></div>}</div>
          <div className="p-5">{manage && !locked ? <Textarea rows={12} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Write release notes in Markdown, or generate them from the resolved issues." className="font-mono text-[13px]" /> : <pre className="whitespace-pre-wrap font-sans text-sm text-charcoal">{r.releaseNotes || 'No release notes were written.'}</pre>}</div>
        </section>
        <AddReleaseIssues open={adding} onClose={() => setAdding(false)} release={r} onAdded={reload} />
        <ConfirmDialog open={completing} onClose={() => setCompleting(false)} title="Complete release?" confirmLabel={data.readiness.openCritical ? 'Complete anyway' : 'Complete release'} danger={Boolean(data.readiness.openCritical)}
          message={data.readiness.openCritical ? `${data.readiness.openCritical} critical issue(s) are still open. Completing now overrides the readiness check and is recorded in the audit log.` : `${data.readiness.unresolved} issue(s) remain unresolved. Completing locks the release.`}
          onConfirm={async () => { try { await releaseService.complete(id, Boolean(data.readiness.openCritical)); toast.success('Release completed'); reload(); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
        <ConfirmDialog open={del} onClose={() => setDel(false)} danger title="Delete release?" confirmLabel="Delete release" message="Linked issues are kept and simply unlinked from this release." onConfirm={async () => { try { await releaseService.remove(id); toast.success('Release deleted'); nav('/releases'); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
      </>}
    </Async>
  );
}
function AddReleaseIssues({ open, onClose, release, onAdded }) {
  const toast = useToast(); const [pick, setPick] = useState([]);
  const { data } = useFetch(() => issueService.list({ project: release.project._id, limit: 100, sort: '-createdAt' }), [open], { enabled: open });
  const items = (data ? data.items : []).filter((i) => !i.release || i.release._id !== release._id);
  const add = async () => { try { const r = await releaseService.issues(release._id, { add: pick }); toast[r.failed.length ? 'error' : 'success'](r.failed.length ? r.failed[0].message : `${r.added.length} issue(s) added`); setPick([]); onClose(); onAdded(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Add issues to release" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!pick.length} onClick={add}>Add {pick.length || ''}</button></>}>
      <ul className="divide-y divide-line/70">{items.map((i) => (<li key={i._id}><label className="flex cursor-pointer items-center gap-3 py-2.5"><input type="checkbox" checked={pick.includes(i._id)} onChange={() => setPick((s) => (s.includes(i._id) ? s.filter((x) => x !== i._id) : [...s, i._id]))} /><span className="w-16 text-xs font-medium">{i.issueKey}</span><span className="min-w-0 flex-1 truncate text-sm">{i.title}</span>{i.release && <span className="text-xs text-stone">in {i.release.version}</span>}<StatusBadge status={i.status} /></label></li>))}</ul>
      {data && !items.length && <p className="py-6 text-center text-sm text-stone">No other issues are available in this project.</p>}
    </Modal>
  );
}
