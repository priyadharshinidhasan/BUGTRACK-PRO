import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ArrowUpDown } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { issueService } from '../../services/issueService';
import { userService } from '../../services/resources';
import PageHeader from '../../components/common/PageHeader';
import IssueFilters from '../../components/issues/IssueFilters';
import IssueModal from '../../components/issues/IssueModal';
import DataTable from '../../components/tables/DataTable';
import Pagination from '../../components/common/Pagination';
import { StatusBadge, PriorityBadge, TypeBadge } from '../../components/common/Badges';
import Avatar from '../../components/common/Avatar';
import { Async } from '../../components/common/States';
import Modal from '../../components/common/Modal';
import { Field, Select, Input } from '../../components/common/FormField';
import { can, STATUSES, PRIORITIES } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { cleanParams, fmtDate, errMsg } from '../../utils/format';

export default function IssueList() {
  const { user } = useAuth(); const toast = useToast(); const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const filters = Object.fromEntries(sp.entries());
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulk, setBulk] = useState(false);
  const dq = useDebounce(filters.q || '', 300);
  const query = cleanParams({ ...filters, q: dq, limit: 15 });
  const { data, loading, error, reload } = useFetch(() => issueService.list(query), [JSON.stringify(query)]);

  const setFilters = (f) => { setSelected([]); setSp(cleanParams(f)); };
  const setPage = (p) => setSp({ ...cleanParams(filters), page: p });
  const sortBy = (key) => { const cur = filters.sort || '-createdAt'; setFilters({ ...filters, page: '', sort: cur === key ? `-${key}` : key }); };
  const th = (label, key) => <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => sortBy(key)}>{label}<ArrowUpDown size={11} /></button>;

  const columns = [
    { key: 'issueKey', header: th('ID', 'issueKey'), render: (i) => <span className="font-medium text-charcoal">{i.issueKey}</span>, width: 90 },
    { key: 'title', header: th('Title', 'title'), render: (i) => <div className="max-w-md"><p className="truncate font-medium">{i.title}</p><p className="truncate text-xs text-stone">{i.project && i.project.name}{i.labels && i.labels.length ? ` · ${i.labels.join(', ')}` : ''}</p></div> },
    { key: 'type', header: 'Type', render: (i) => <TypeBadge type={i.type} /> },
    { key: 'priority', header: th('Priority', 'priority'), render: (i) => <PriorityBadge priority={i.priority} /> },
    { key: 'status', header: th('Status', 'status'), render: (i) => <StatusBadge status={i.status} /> },
    { key: 'assignee', header: 'Assignee', render: (i) => i.assignee ? <span className="flex items-center gap-2"><Avatar user={i.assignee} size="xs" />{i.assignee.name}</span> : <span className="text-stone">Unassigned</span> },
    { key: 'dueDate', header: th('Due', 'dueDate'), render: (i) => <span className={i.isOverdue ? 'font-medium text-danger' : ''}>{fmtDate(i.dueDate)}</span> },
  ];

  return (
    <>
      <PageHeader title="All issues" description="Search, filter and triage every issue you have access to."
        actions={can(user, 'issue:create') && <button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={16} />New issue</button>} />
      <IssueFilters filters={filters} onChange={setFilters}
        extra={<label className="flex items-center gap-1.5 text-xs text-charcoal"><input type="checkbox" checked={filters.overdue === 'true'} onChange={(e) => setFilters({ ...filters, overdue: e.target.checked ? 'true' : '' })} />Overdue only</label>} />
      {selected.length > 0 && can(user, 'issue:bulk') && (
        <div className="mb-3 flex items-center gap-3 rounded border border-gold/50 bg-softgold/30 px-4 py-2 text-sm"><span>{selected.length} selected</span><button className="btn-primary btn-sm" onClick={() => setBulk(true)}>Bulk update</button><button className="btn-ghost btn-sm" onClick={() => setSelected([])}>Clear selection</button></div>
      )}
      <div className="card overflow-hidden">
        <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No issues match these filters', message: 'Adjust the filters or report a new issue.', action: can(user, 'issue:create') && <button className="btn-primary btn-sm" onClick={() => setShowNew(true)}>Report an issue</button> }}>
          {data && <>
            <DataTable columns={columns} rows={data.items} onRowClick={(i) => nav(`/issues/${i._id}`)} selectable={can(user, 'issue:bulk')} selected={selected}
              onToggle={(id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))} onToggleAll={(on) => setSelected(on ? data.items.map((i) => i._id) : [])} />
            <Pagination pagination={data.pagination} onChange={setPage} />
          </>}
        </Async>
      </div>
      <IssueModal open={showNew} onClose={() => setShowNew(false)} defaultProject={filters.project} onSaved={(i) => { reload(); nav(`/issues/${i._id}`); }} />
      <BulkModal open={bulk} ids={selected} onClose={() => setBulk(false)} onDone={(r) => { setSelected([]); reload(); (r.failed.length ? toast.error : toast.success)(`${r.updated.length} updated${r.failed.length ? `, ${r.failed.length} failed: ${r.failed[0].message}` : ''}`); }} />
    </>
  );
}

function BulkModal({ open, ids, onClose, onDone }) {
  const [patch, setPatch] = useState({}); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [users, setUsers] = useState([]);
  useFetch(() => userService.list({ isActive: 'true', role: 'developer,project_manager', limit: 200 }).then((d) => { setUsers(d.items); return d; }), [open], { enabled: open });
  const apply = async () => {
    const body = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, v === 'none' ? null : v]));
    if (!Object.keys(body).length) { setErr('Choose at least one change'); return; }
    setBusy(true); setErr('');
    try { onDone(await issueService.bulk(ids, body)); onClose(); setPatch({}); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Update ${ids.length} issue${ids.length > 1 ? 's' : ''}`} size="sm" footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={apply} disabled={busy}>{busy ? 'Applying…' : 'Apply changes'}</button></>}>
      {err && <p className="mb-3 text-sm text-danger" role="alert">{err}</p>}
      <div className="space-y-3">
        <Field label="Status"><Select value={patch.status || ''} onChange={(e) => setPatch({ ...patch, status: e.target.value })}><option value="">No change</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Priority"><Select value={patch.priority || ''} onChange={(e) => setPatch({ ...patch, priority: e.target.value })}><option value="">No change</option>{PRIORITIES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Assignee"><Select value={patch.assignee || ''} onChange={(e) => setPatch({ ...patch, assignee: e.target.value })}><option value="">No change</option><option value="none">Unassign</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        {['Open', 'In Review'].includes(patch.status) && <Field label="Reason (required when sending back or reopening)"><Input value={patch.reason || ''} onChange={(e) => setPatch({ ...patch, reason: e.target.value })} /></Field>}
        <p className="text-xs text-stone">Each issue is checked against the workflow and your permissions. Issues that cannot be updated are reported afterwards.</p>
      </div>
    </Modal>
  );
}
