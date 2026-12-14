import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Modal from '../common/Modal';
import { Field, Input, Select, Textarea } from '../common/FormField';
import { projectService } from '../../services/projectService';
import { userService } from '../../services/resources';
import { PROJECT_STATUSES, PRIORITIES } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { toInputDate, errMsg } from '../../utils/format';

const schema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
  projectKey: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,5}$/, 'Use 2-6 letters or digits, starting with a letter').optional().or(z.literal('')),
  description: z.string().max(4000).optional(), status: z.enum(PROJECT_STATUSES), priority: z.enum(PRIORITIES), owner: z.string().optional(),
  startDate: z.string().optional(), endDate: z.string().optional(),
}).refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, { message: 'End date must be on or after the start date', path: ['endDate'] });

export default function ProjectModal({ open, onClose, project, onSaved }) {
  const toast = useToast(); const [managers, setManagers] = useState([]); const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (!open) return;
    setError('');
    reset(project ? { name: project.name, projectKey: project.projectKey, description: project.description, status: project.status, priority: project.priority, owner: project.owner._id, startDate: toInputDate(project.startDate), endDate: toInputDate(project.endDate) } : { name: '', projectKey: '', description: '', status: 'Planning', priority: 'Medium', owner: '', startDate: '', endDate: '' });
    userService.list({ role: 'admin,project_manager', isActive: 'true', limit: 100 }).then((d) => setManagers(d.items)).catch(() => {});
  }, [open, project, reset]);
  const submit = async (v) => {
    setError('');
    const body = { ...v }; if (!body.owner) delete body.owner;
    if (project) { delete body.projectKey; body.startDate = v.startDate || null; body.endDate = v.endDate || null; } else { if (!body.startDate) delete body.startDate; if (!body.endDate) delete body.endDate; }
    try { const d = project ? await projectService.update(project._id, body) : await projectService.create(body); toast.success(project ? 'Project updated' : 'Project created'); onSaved(d.project); onClose(); } catch (e) { setError(errMsg(e)); }
  };
  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'Create project'} footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" type="submit" form="project-form" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : project ? 'Save changes' : 'Create project'}</button></>}>
      <form id="project-form" onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {error && <div className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Project name *" htmlFor="pname" error={errors.name && errors.name.message}><Input id="pname" error={errors.name} {...register('name')} /></Field>
          <Field label="Key *" htmlFor="pkey" hint={project ? 'Cannot be changed' : 'e.g. PAY'} error={errors.projectKey && errors.projectKey.message}><Input id="pkey" disabled={Boolean(project)} error={errors.projectKey} {...register('projectKey')} /></Field>
        </div>
        <Field label="Description" htmlFor="pdesc"><Textarea id="pdesc" rows={3} {...register('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" htmlFor="pstatus"><Select id="pstatus" {...register('status')}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Priority" htmlFor="pprio"><Select id="pprio" {...register('priority')}>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Project manager" htmlFor="powner"><Select id="powner" {...register('owner')}><option value="">{project ? 'Keep current' : 'Me'}</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="pstart"><Input id="pstart" type="date" {...register('startDate')} /></Field>
          <Field label="Deadline" htmlFor="pend" error={errors.endDate && errors.endDate.message}><Input id="pend" type="date" error={errors.endDate} {...register('endDate')} /></Field>
        </div>
      </form>
    </Modal>
  );
}
