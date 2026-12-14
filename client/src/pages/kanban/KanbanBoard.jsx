import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, useSensor, useSensors, useDraggable, useDroppable, closestCorners } from '@dnd-kit/core';
import { GripVertical, CalendarClock } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { issueService } from '../../services/issueService';
import PageHeader from '../../components/common/PageHeader';
import IssueFilters from '../../components/issues/IssueFilters';
import { PriorityBadge, TypeBadge, Pill } from '../../components/common/Badges';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
import { Field, Input } from '../../components/common/FormField';
import { Async } from '../../components/common/States';
import { STATUSES, STATUS_COLORS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { cleanParams, fmtDate, errMsg } from '../../utils/format';

const needsReason = (from, to) => (['Resolved', 'Closed'].includes(from) && ['Open', 'In Progress'].includes(to)) || (from === 'In Review' && to === 'Open');

function CardBody({ issue, dragging }) {
  return (
    <div className={`rounded-lg border bg-white p-3 shadow-card ${dragging ? 'border-gold shadow-pop' : 'border-line'}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2"><Link to={`/issues/${issue._id}`} onPointerDown={(e) => e.stopPropagation()} className="text-xs font-semibold text-charcoal hover:underline">{issue.issueKey}</Link><PriorityBadge priority={issue.priority} /></div>
      <p className="text-sm font-medium leading-snug">{issue.title}</p>
      {issue.labels.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{issue.labels.slice(0, 3).map((l) => <Pill key={l}>{l}</Pill>)}</div>}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone">
        <span className="flex items-center gap-2"><TypeBadge type={issue.type} />{issue.dueDate && <span className={`inline-flex items-center gap-1 ${issue.isOverdue ? 'font-medium text-danger' : ''}`}><CalendarClock size={12} />{fmtDate(issue.dueDate)}</span>}</span>
        {issue.assignee ? <Avatar user={issue.assignee} size="xs" /> : <span>Unassigned</span>}
      </div>
    </div>
  );
}
function DraggableCard({ issue }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: issue._id });
  return (
    <div ref={setNodeRef} className={`group relative touch-none ${isDragging ? 'opacity-40' : ''}`} {...listeners} {...attributes} aria-roledescription="Draggable issue card">
      <GripVertical size={14} className="pointer-events-none absolute right-1 top-1/2 hidden -translate-y-1/2 text-stone group-hover:block" />
      <CardBody issue={issue} />
    </div>
  );
}
function Column({ status, issues }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} className={`flex w-[290px] shrink-0 flex-col rounded-lg border bg-ivory/70 ${isOver ? 'border-gold bg-softgold/30' : 'border-line'}`} aria-label={`${status} column`}>
      <header className="flex items-center justify-between border-b border-line px-3 py-2.5"><h3 className="flex items-center gap-2 text-sm font-bold"><span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[status] }} />{status}</h3><span className="rounded bg-white px-1.5 py-0.5 text-xs font-medium text-charcoal">{issues.length}</span></header>
      <div className="scroll-thin flex max-h-[calc(100vh-290px)] min-h-[120px] flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
        {issues.map((i) => <DraggableCard key={i._id} issue={i} />)}
        {!issues.length && <p className="px-2 py-6 text-center text-xs text-stone">Drop an issue here</p>}
      </div>
    </section>
  );
}

export default function KanbanBoard() {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const filters = Object.fromEntries(sp.entries());
  const dq = useDebounce(filters.q || '', 300);
  const query = cleanParams({ ...filters, q: dq, limit: 100, sort: '-updatedAt' });
  const { data, loading, error, reload } = useFetch(() => issueService.list(query), [JSON.stringify(query)]);
  const [issues, setIssues] = useState([]);
  const [active, setActive] = useState(null);
  const [pending, setPending] = useState(null); const [reason, setReason] = useState('');
  useEffect(() => { if (data) setIssues(data.items); }, [data]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  const move = async (issue, to, why) => {
    const previous = issues;
    setIssues((s) => s.map((i) => (i._id === issue._id ? { ...i, status: to } : i))); // optimistic
    try {
      const d = await issueService.setStatus(issue._id, to, why);
      setIssues((s) => s.map((i) => (i._id === issue._id ? d.issue : i)));
      toast.success(`${issue.issueKey} moved to ${to}`);
    } catch (e) {
      setIssues(previous); // restore previous card position
      toast.error(errMsg(e));
    }
  };
  const onDragEnd = ({ active: a, over }) => {
    setActive(null);
    if (!over) return;
    const issue = issues.find((i) => i._id === a.id);
    if (!issue || issue.status === over.id) return;
    if (needsReason(issue.status, over.id)) { setPending({ issue, to: over.id }); setReason(''); return; }
    move(issue, over.id);
  };
  const confirmReason = () => { if (reason.trim().length < 3) { toast.error('Please give a short explanation.'); return; } const { issue, to } = pending; setPending(null); move(issue, to, reason.trim()); };

  return (
    <>
      <PageHeader title="Kanban board" description="Drag cards between columns to change status. Every move is validated against the workflow and saved." />
      <IssueFilters filters={filters} onChange={(f) => setSp(cleanParams(f))} saved={false} />
      <Async loading={loading && !issues.length} error={error} onRetry={reload}>
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => setActive(issues.find((i) => i._id === e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}>
          <div className="scroll-thin -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
            {STATUSES.map((s) => <Column key={s} status={s} issues={issues.filter((i) => i.status === s)} />)}
          </div>
          <DragOverlay>{active ? <div className="w-[270px] rotate-1"><CardBody issue={active} dragging /></div> : null}</DragOverlay>
        </DndContext>
        {data && data.pagination.total > 100 && <p className="text-xs text-stone">Showing the 100 most recently updated of {data.pagination.total} matching issues. Narrow the filters to see others.</p>}
      </Async>
      <Modal open={Boolean(pending)} onClose={() => setPending(null)} size="sm" title={pending ? `Move ${pending.issue.issueKey} to ${pending.to}` : ''} footer={<><button className="btn-secondary" onClick={() => setPending(null)}>Cancel</button><button className="btn-primary" onClick={confirmReason}>Move issue</button></>}>
        <Field label="Why is this being reopened or sent back?" hint="Posted as a comment on the issue."><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
      </Modal>
    </>
  );
}
