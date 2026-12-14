import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2, Eye, EyeOff, Paperclip, Link2, X, Download, Clock, ShieldAlert } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { issueService } from '../../services/issueService';
import { projectService } from '../../services/projectService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { can } from '../../constants';
import { StatusBadge, PriorityBadge, TypeBadge, Pill } from '../../components/common/Badges';
import Avatar from '../../components/common/Avatar';
import Tabs from '../../components/common/Tabs';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Async } from '../../components/common/States';
import { Select, Input, Field } from '../../components/common/FormField';
import IssueModal from '../../components/issues/IssueModal';
import CommentSection from '../../components/issues/CommentSection';
import ActivityItem from '../../components/common/ActivityItem';
import { fmtDate, fmtDateTime, timeLeft, errMsg } from '../../utils/format';

const needsReason = (from, to) => (['Resolved', 'Closed'].includes(from) && ['Open', 'In Progress'].includes(to)) || (from === 'In Review' && to === 'Open');
const SLA_TEXT = { met: 'Met', breached: 'Breached', pending: 'On track', at_risk: 'At risk', none: '—' };
const SLA_TONE = { met: '#4F7F5E', breached: '#A23B3B', pending: '#898B84', at_risk: '#B87333', none: '#898B84' };

function Section({ title, children, action }) {
  return <section className="card"><div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="text-sm font-bold">{title}</h3>{action}</div><div className="p-5">{children}</div></section>;
}
function Row({ label, children }) { return <div className="flex items-start justify-between gap-3 py-2 text-sm"><dt className="text-stone">{label}</dt><dd className="min-w-0 text-right font-medium">{children}</dd></div>; }

export default function IssueDetail() {
  const { id } = useParams(); const nav = useNavigate();
  const { user } = useAuth(); const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => issueService.get(id), [id]);
  const [tab, setTab] = useState('comments');
  const [history, setHistory] = useState(null);
  const [edit, setEdit] = useState(false); const [del, setDel] = useState(false);
  const [pending, setPending] = useState(null); const [reason, setReason] = useState('');
  const [linking, setLinking] = useState(false);
  const [members, setMembers] = useState([]);
  const issue = data && data.issue;

  useEffect(() => { setHistory(null); }, [id]);
  useEffect(() => { if (tab === 'history' && !history) issueService.history(id).then((d) => setHistory(d.items)).catch((e) => toast.error(errMsg(e))); }, [tab, id]); // eslint-disable-line
  useEffect(() => { if (issue && can(user, 'issue:assign')) projectService.members(issue.project._id).then((d) => setMembers([d.owner, ...d.members.filter((m) => m._id !== d.owner._id)])).catch(() => {}); }, [issue && issue.project._id]); // eslint-disable-line

  const act = async (fn, ok) => { try { await fn(); ok && toast.success(ok); await reload(); setHistory(null); } catch (e) { toast.error(errMsg(e)); } };
  const changeStatus = (to) => { if (needsReason(issue.status, to)) { setPending(to); setReason(''); } else act(() => issueService.setStatus(id, to), `Moved to ${to}`); };
  const confirmReason = async () => { if (reason.trim().length < 3) { toast.error('Please give a short explanation.'); return; } const to = pending; setPending(null); await act(() => issueService.setStatus(id, to, reason.trim()), `Moved to ${to}`); };
  const upload = async (e) => { const files = e.target.files; if (!files.length) return; await act(() => issueService.upload(id, files), 'File uploaded'); e.target.value = ''; };

  const projectMembers = data ? data.projectMembers.map((m) => ({ ...m, _id: m._id })) : [];
  const canEdit = issue && (can(user, 'project:manage') || (user.role === 'qa' && issue.reporter._id === user.id) || (user.role === 'developer' && issue.assignee && issue.assignee._id === user.id));

  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {issue && (<>
        <div className="mb-6">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-stone"><Link to={`/projects/${issue.project._id}`} className="hover:text-ink">{issue.project.name}</Link><span>/</span><span className="font-semibold text-charcoal">{issue.issueKey}</span></div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <h1 className="text-2xl font-extrabold leading-snug">{issue.title}</h1>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button className="btn-secondary btn-sm" onClick={() => act(() => issueService.watch(id, !data.isWatching), data.isWatching ? 'Stopped watching' : 'Watching this issue')}>{data.isWatching ? <><EyeOff size={14} />Unwatch</> : <><Eye size={14} />Watch</>}</button>
              {canEdit && <button className="btn-secondary btn-sm" onClick={() => setEdit(true)}><Pencil size={14} />Edit</button>}
              {can(user, 'issue:delete') && <button className="btn-secondary btn-sm text-danger" onClick={() => setDel(true)}><Trash2 size={14} />Delete</button>}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><StatusBadge status={issue.status} /><PriorityBadge priority={issue.priority} /><TypeBadge type={issue.type} />{issue.isOverdue && <Pill tone="#A23B3B">Overdue</Pill>}{issue.labels.map((l) => <Pill key={l}>{l}</Pill>)}</div>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-5">
            <Section title="Description">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-charcoal">{issue.description || <span className="text-stone">No description provided.</span>}</p>
              {(issue.reproductionSteps || issue.expectedResult || issue.actualResult || issue.environment) && (
                <div className="mt-5 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                  {issue.reproductionSteps && <div className="md:col-span-2"><h4 className="mb-1 text-xs font-bold text-stone">Steps to reproduce</h4><p className="whitespace-pre-wrap text-sm">{issue.reproductionSteps}</p></div>}
                  {issue.expectedResult && <div><h4 className="mb-1 text-xs font-bold text-stone">Expected result</h4><p className="text-sm">{issue.expectedResult}</p></div>}
                  {issue.actualResult && <div><h4 className="mb-1 text-xs font-bold text-stone">Actual result</h4><p className="text-sm">{issue.actualResult}</p></div>}
                  {issue.environment && <div><h4 className="mb-1 text-xs font-bold text-stone">Environment</h4><p className="text-sm">{issue.environment}</p></div>}
                </div>
              )}
            </Section>

            <Section title={`Attachments (${issue.attachments.length})`} action={<label className="btn-secondary btn-sm cursor-pointer"><Paperclip size={14} />Attach files<input type="file" multiple className="hidden" onChange={upload} accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.json" /></label>}>
              {!issue.attachments.length ? <p className="text-sm text-stone">No files attached. Screenshots (PNG, JPG, GIF, WEBP), PDF, TXT, CSV or JSON up to 5 MB.</p> : (
                <ul className="divide-y divide-line/70">{issue.attachments.map((a) => (
                  <li key={a._id} className="flex items-center gap-3 py-2 text-sm"><Paperclip size={14} className="text-gold" /><a className="link min-w-0 flex-1 truncate" href={issueService.attachmentUrl(id, a._id)} target="_blank" rel="noreferrer">{a.originalName}</a><span className="text-xs text-stone">{(a.size / 1024).toFixed(1)} KB</span>
                    <a href={issueService.attachmentUrl(id, a._id, true)} className="text-stone hover:text-ink" aria-label="Download"><Download size={14} /></a>
                    <button className="text-stone hover:text-danger" aria-label="Remove attachment" onClick={() => act(() => issueService.removeAttachment(id, a._id), 'Attachment removed')}><X size={14} /></button></li>))}</ul>)}
            </Section>

            {(issue.parent || data.children.length > 0) && (
              <Section title="Parent and child issues">
                {issue.parent && <p className="mb-2 text-sm"><span className="text-stone">Parent: </span><Link className="link" to={`/issues/${issue.parent._id}`}>{issue.parent.issueKey}</Link> {issue.parent.title}</p>}
                <ul className="space-y-1.5">{data.children.map((c) => <li key={c._id} className="flex items-center gap-2 text-sm"><Link className="link" to={`/issues/${c._id}`}>{c.issueKey}</Link><span className="flex-1 truncate">{c.title}</span><StatusBadge status={c.status} /></li>)}</ul>
              </Section>
            )}

            <div>
              <Tabs value={tab} onChange={setTab} tabs={[{ value: 'comments', label: 'Comments', count: data.comments.length }, { value: 'history', label: 'History' }]} />
              {tab === 'comments' ? <div className="card card-pad"><CommentSection issueId={id} comments={data.comments} members={projectMembers} onChange={reload} /></div> : (
                <div className="card card-pad">{!history ? <p className="text-sm text-stone">Loading history…</p> : !history.length ? <p className="text-sm text-stone">No recorded changes.</p> : <ul className="divide-y divide-line/60">{history.map((h) => <ActivityItem key={h._id} item={h} />)}</ul>}</div>
              )}
            </div>
          </div>

          <aside className="space-y-5">
            <Section title="Status">
              <label className="label" htmlFor="status-select">Move this issue to</label>
              <Select id="status-select" value={issue.status} onChange={(e) => changeStatus(e.target.value)} disabled={!issue.allowedStatuses.length}>
                <option value={issue.status}>{issue.status} (current)</option>
                {issue.allowedStatuses.map((s) => <option key={s}>{s}</option>)}
              </Select>
              {!issue.allowedStatuses.length && <p className="mt-2 text-xs text-stone">Your role has no available transitions from this status.</p>}
            </Section>
            <section className="card px-5 py-2"><h3 className="pt-3 text-sm font-bold">Details</h3>
              <dl className="divide-y divide-line/70">
                <Row label="Assignee">{can(user, 'issue:assign') ? (
                  <Select className="w-44 py-1" value={issue.assignee ? issue.assignee._id : ''} onChange={(e) => act(() => issueService.assign(id, e.target.value || null), 'Assignee updated')} aria-label="Assignee"><option value="">Unassigned</option>{members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}</Select>
                ) : issue.assignee ? <span className="inline-flex items-center gap-2"><Avatar user={issue.assignee} size="xs" />{issue.assignee.name}</span> : <span className="text-stone">Unassigned</span>}</Row>
                <Row label="Reporter"><span className="inline-flex items-center gap-2"><Avatar user={issue.reporter} size="xs" />{issue.reporter.name}</span></Row>
                <Row label="Project"><Link className="link" to={`/projects/${issue.project._id}`}>{issue.project.projectKey}</Link></Row>
                <Row label="Due date">{issue.dueDate ? <span className={issue.isOverdue ? 'text-danger' : ''}>{fmtDate(issue.dueDate)}</span> : '—'}</Row>
                <Row label="Estimated effort">{issue.estimatedEffort != null ? `${issue.estimatedEffort} h` : '—'}</Row>
                <Row label="Actual effort">{issue.actualEffort != null ? `${issue.actualEffort} h` : '—'}</Row>
                <Row label="Category">{issue.category || '—'}</Row>
                <Row label="Sprint">{issue.sprint ? <Link className="link" to={`/sprints/${issue.sprint._id}`}>{issue.sprint.name}</Link> : '—'}</Row>
                <Row label="Release">{issue.release ? <Link className="link" to={`/releases/${issue.release._id}`}>{issue.release.version}</Link> : '—'}</Row>
                <Row label="Created">{fmtDateTime(issue.createdAt)}</Row>
                <Row label="Updated">{fmtDateTime(issue.updatedAt)}</Row>
                {issue.reopenCount > 0 && <Row label="Reopened">{issue.reopenCount}×</Row>}
              </dl>
            </section>
            <section className="card px-5 py-3"><h3 className="flex items-center gap-2 pt-1 text-sm font-bold"><ShieldAlert size={14} className="text-gold" />SLA</h3>
              {issue.responseDeadline ? <dl className="divide-y divide-line/70">
                <Row label="First response"><Pill tone={SLA_TONE[issue.sla.response]}>{SLA_TEXT[issue.sla.response]}</Pill></Row>
                <Row label="Response due"><span title={fmtDateTime(issue.responseDeadline)}>{issue.firstResponseAt ? `Responded ${fmtDateTime(issue.firstResponseAt)}` : timeLeft(issue.responseDeadline)}</span></Row>
                <Row label="Resolution"><Pill tone={SLA_TONE[issue.sla.resolution]}>{SLA_TEXT[issue.sla.resolution]}</Pill></Row>
                <Row label="Resolution due"><span title={fmtDateTime(issue.resolutionDeadline)}>{issue.resolvedAt ? `Resolved ${fmtDateTime(issue.resolvedAt)}` : timeLeft(issue.resolutionDeadline)}</span></Row>
              </dl> : <p className="py-2 text-sm text-stone">No SLA policy applies to this issue.</p>}
            </section>
            <Section title={`Linked issues (${issue.links.length})`} action={<button className="btn-ghost btn-sm" onClick={() => setLinking(true)}><Link2 size={14} />Link</button>}>
              {!issue.links.length ? <p className="text-sm text-stone">No related issues.</p> : <ul className="space-y-2">{issue.links.map((l) => (
                <li key={l.issue._id} className="flex items-center gap-2 text-sm"><span className="w-24 shrink-0 text-xs text-stone">{l.type.replace(/_/g, ' ')}</span><Link className="link shrink-0" to={`/issues/${l.issue._id}`}>{l.issue.issueKey}</Link><span className="min-w-0 flex-1 truncate">{l.issue.title}</span>
                  <button className="text-stone hover:text-danger" aria-label="Remove link" onClick={() => act(() => issueService.unlink(id, l.issue._id), 'Link removed')}><X size={14} /></button></li>))}</ul>}
            </Section>
            <Section title={`Watchers (${issue.watchers.length})`}><div className="flex flex-wrap gap-2">{issue.watchers.map((w) => <Avatar key={w._id} user={w} size="sm" />)}{!issue.watchers.length && <p className="text-sm text-stone">Nobody is watching.</p>}</div></Section>
          </aside>
        </div>

        <IssueModal open={edit} issue={issue} onClose={() => setEdit(false)} onSaved={() => { reload(); setHistory(null); }} />
        <ConfirmDialog open={del} danger title={`Delete ${issue.issueKey}?`} message="This permanently deletes the issue, its comments and attachments. This cannot be undone." confirmLabel="Delete issue" onClose={() => setDel(false)}
          onConfirm={async () => { try { await issueService.remove(id); toast.success('Issue deleted'); nav('/issues'); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
        <Modal open={Boolean(pending)} onClose={() => setPending(null)} size="sm" title={`Move to ${pending}`} footer={<><button className="btn-secondary" onClick={() => setPending(null)}>Cancel</button><button className="btn-primary" onClick={confirmReason}>Confirm and post</button></>}>
          <Field label="Why is this being reopened or sent back?" hint="This explanation is posted as a comment on the issue."><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus placeholder="e.g. Still fails on Safari 17" /></Field>
        </Modal>
        <LinkModal open={linking} onClose={() => setLinking(false)} issueId={id} onLinked={() => { reload(); setHistory(null); }} />
      </>)}
    </Async>
  );
}

function LinkModal({ open, onClose, issueId, onLinked }) {
  const toast = useToast(); const [q, setQ] = useState(''); const [results, setResults] = useState([]); const [type, setType] = useState('relates_to');
  useEffect(() => { if (!open || q.trim().length < 2) { setResults([]); return; } const t = setTimeout(() => issueService.list({ q, limit: 6 }).then((d) => setResults(d.items.filter((i) => i._id !== issueId))).catch(() => {}), 250); return () => clearTimeout(t); }, [q, open, issueId]);
  const pick = async (i) => { try { await issueService.link(issueId, { issue: i._id, type }); toast.success('Issues linked'); onLinked(); onClose(); setQ(''); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Modal open={open} onClose={onClose} size="sm" title="Link an issue">
      <div className="space-y-3">
        <Field label="Relationship"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="relates_to">Relates to</option><option value="blocks">Blocks</option><option value="is_blocked_by">Is blocked by</option></Select></Field>
        <Field label="Find an issue" hint="Search by key or title"><Input value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></Field>
        <ul className="divide-y divide-line/70">{results.map((i) => <li key={i._id}><button className="flex w-full items-center gap-2 py-2 text-left text-sm hover:bg-ivory" onClick={() => pick(i)}><span className="font-medium">{i.issueKey}</span><span className="truncate">{i.title}</span></button></li>)}</ul>
      </div>
    </Modal>
  );
}
