import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lightbulb, Copy } from 'lucide-react';
import { PRIORITIES, ISSUE_TYPES } from '../../constants';
import { Field, Input, Select, Textarea } from '../common/FormField';
import { projectService } from '../../services/projectService';
import { issueService } from '../../services/issueService';
import useDebounce from '../../hooks/useDebounce';
import { can } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { toInputDate, errMsg } from '../../utils/format';
import { Link } from 'react-router-dom';

export const issueSchema = z.object({
  project: z.string().min(1, 'Choose a project'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200, 'Title must be 200 characters or fewer'),
  description: z.string().max(10000).optional(),
  type: z.enum(ISSUE_TYPES),
  priority: z.enum(PRIORITIES, { errorMap: () => ({ message: 'Choose a priority' }) }),
  category: z.string().max(60).optional(),
  assignee: z.string().optional(),
  dueDate: z.string().optional(),
  estimatedEffort: z.union([z.literal(''), z.coerce.number().min(0, 'Cannot be negative').max(10000)]).optional(),
  environment: z.string().max(500).optional(),
  labels: z.string().max(300).optional(),
  reproductionSteps: z.string().max(5000).optional(),
  expectedResult: z.string().max(2000).optional(),
  actualResult: z.string().max(2000).optional(),
});

// Used for both create and edit. `issue` present => edit mode (project is locked).
export default function IssueForm({ issue, defaultProject, onSubmit, onCancel, formId = 'issue-form' }) {
  const { user } = useAuth();
  const isEdit = Boolean(issue);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState('');
  const [dups, setDups] = useState([]);
  const [suggest, setSuggest] = useState(null);
  const [sg, setSg] = useState({ severity: '', affectedUsers: '', businessImpact: '', securityImpact: false });

  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(issueSchema),
    defaultValues: issue ? {
      project: issue.project._id || issue.project, title: issue.title, description: issue.description, type: issue.type, priority: issue.priority, category: issue.category,
      assignee: issue.assignee ? issue.assignee._id : '', dueDate: toInputDate(issue.dueDate), estimatedEffort: issue.estimatedEffort ?? '', environment: issue.environment,
      labels: (issue.labels || []).join(', '), reproductionSteps: issue.reproductionSteps, expectedResult: issue.expectedResult, actualResult: issue.actualResult,
    } : { project: defaultProject || '', type: 'Bug', priority: 'Medium', title: '', description: '', assignee: '', dueDate: '', estimatedEffort: '', labels: '' },
  });
  const project = watch('project'); const title = useDebounce(watch('title') || '', 600);

  useEffect(() => { projectService.list({ limit: 100 }).then((d) => setProjects(d.items.filter((p) => !['Completed', 'Archived'].includes(p.status) || (issue && p._id === (issue.project._id || issue.project))))).catch((e) => setError(errMsg(e))); }, [issue]);
  useEffect(() => { if (project) projectService.members(project).then((d) => setMembers([d.owner, ...d.members.filter((m) => m._id !== d.owner._id)])).catch(() => setMembers([])); else setMembers([]); }, [project]);
  // Duplicate assistance: suggestions only; never blocks submission.
  useEffect(() => {
    if (isEdit || !project || title.trim().length < 8) { setDups([]); return; }
    issueService.duplicates({ project, title }).then((d) => setDups(d.suggestions)).catch(() => setDups([]));
  }, [project, title, isEdit]);

  const askPriority = async () => { try { setSuggest(await issueService.suggestPriority({ type: watch('type'), severity: sg.severity || undefined, affectedUsers: sg.affectedUsers ? Number(sg.affectedUsers) : undefined, businessImpact: sg.businessImpact || undefined, securityImpact: sg.securityImpact })); } catch (e) { setError(errMsg(e)); } };
  const canAssign = useMemo(() => can(user, 'issue:assign'), [user]);

  const submit = async (v) => {
    setError('');
    const body = {
      ...v, estimatedEffort: v.estimatedEffort === '' || v.estimatedEffort === undefined ? undefined : Number(v.estimatedEffort),
      labels: (v.labels || '').split(',').map((l) => l.trim()).filter(Boolean), dueDate: v.dueDate || (isEdit ? null : undefined),
      ...(canAssign ? { assignee: v.assignee || null } : { assignee: undefined }),
    };
    if (isEdit) delete body.project;
    if (!isEdit && !body.assignee) delete body.assignee;
    try { await onSubmit(body); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <form id={formId} onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      {error && <div className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project *" htmlFor="project" error={errors.project && errors.project.message}>
          <Select id="project" disabled={isEdit} error={errors.project} {...register('project')}><option value="">Select a project</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.projectKey} · {p.name}</option>)}</Select>
        </Field>
        <Field label="Issue type" htmlFor="type"><Select id="type" {...register('type')}>{ISSUE_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
      </div>
      <Field label="Title *" htmlFor="title" error={errors.title && errors.title.message}><Input id="title" placeholder="Summarise the problem in one line" error={errors.title} {...register('title')} /></Field>
      {dups.length > 0 && (
        <div className="rounded border border-gold/50 bg-softgold/30 p-3 text-sm" role="note">
          <p className="flex items-center gap-2 font-medium"><Copy size={14} />Possible duplicates</p>
          <ul className="mt-1.5 space-y-1">{dups.map((d) => <li key={d.issue.id}><Link target="_blank" className="link" to={`/issues/${d.issue.id}`}>{d.issue.issueKey}</Link> {d.issue.title} <span className="text-xs text-stone">({Math.round(d.score * 100)}% similar, {d.issue.status})</span></li>)}</ul>
          <p className="mt-1.5 text-xs text-stone">Suggestions are based on shared words only. Check them before filing a new issue.</p>
        </div>
      )}
      <Field label="Description" htmlFor="description"><Textarea id="description" rows={4} {...register('description')} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Priority *" htmlFor="priority" error={errors.priority && errors.priority.message}><Select id="priority" error={errors.priority} {...register('priority')}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</Select></Field>
        <Field label="Due date" htmlFor="due"><Input id="due" type="date" {...register('dueDate')} /></Field>
        <Field label="Estimated effort (hours)" htmlFor="effort" error={errors.estimatedEffort && errors.estimatedEffort.message}><Input id="effort" type="number" min="0" step="0.5" error={errors.estimatedEffort} {...register('estimatedEffort')} /></Field>
      </div>
      {!isEdit && (
        <details className="rounded border border-line bg-ivory/50 p-3 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium"><Lightbulb size={14} className="text-gold" />Help me choose a priority</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Select value={sg.severity} onChange={(e) => setSg({ ...sg, severity: e.target.value })} aria-label="Severity"><option value="">Severity</option><option value="blocker">Blocker</option><option value="major">Major</option><option value="minor">Minor</option><option value="cosmetic">Cosmetic</option></Select>
            <Select value={sg.businessImpact} onChange={(e) => setSg({ ...sg, businessImpact: e.target.value })} aria-label="Business impact"><option value="">Business impact</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select>
            <Input type="number" min="0" placeholder="Users affected" value={sg.affectedUsers} onChange={(e) => setSg({ ...sg, affectedUsers: e.target.value })} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={sg.securityImpact} onChange={(e) => setSg({ ...sg, securityImpact: e.target.checked })} />Security implications</label>
          </div>
          <button type="button" className="btn-secondary btn-sm mt-3" onClick={askPriority}>Get recommendation</button>
          {suggest && (
            <div className="mt-3 rounded bg-white p-3"><p>Recommended priority: <strong>{suggest.suggested}</strong> <span className="text-xs text-stone">(recommendation, not a confirmed value)</span></p>
              <ul className="mt-1 list-disc pl-5 text-xs text-charcoal">{suggest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => setValue('priority', suggest.suggested)}>Apply {suggest.suggested}</button></div>
          )}
        </details>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {canAssign && <Field label="Assignee" htmlFor="assignee"><Select id="assignee" {...register('assignee')}><option value="">Unassigned</option>{members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}</Select></Field>}
        <Field label="Category" htmlFor="category"><Input id="category" placeholder="e.g. Frontend, Backend" {...register('category')} /></Field>
        <Field label="Environment" htmlFor="env"><Input id="env" placeholder="e.g. Production, Chrome 126" {...register('environment')} /></Field>
        <Field label="Labels" htmlFor="labels" hint="Comma separated"><Input id="labels" placeholder="regression, customer-reported" {...register('labels')} /></Field>
      </div>
      <Field label="Steps to reproduce" htmlFor="steps"><Textarea id="steps" rows={3} placeholder={'1. Go to…\n2. Click…'} {...register('reproductionSteps')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Expected result" htmlFor="exp"><Textarea id="exp" rows={2} {...register('expectedResult')} /></Field>
        <Field label="Actual result" htmlFor="act"><Textarea id="act" rows={2} {...register('actualResult')} /></Field>
      </div>
      {onCancel && <span className="hidden">{isSubmitting}</span>}
    </form>
  );
}
