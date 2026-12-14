import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, Clock, Timer, Pencil } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { slaService } from '../../services/resources';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import RangeFilter, { rangeParams } from '../../components/common/RangeFilter';
import DataTable from '../../components/tables/DataTable';
import Modal from '../../components/common/Modal';
import ChartCard from '../../components/common/ChartCard';
import { Field, Input, Select } from '../../components/common/FormField';
import { PriorityBadge, StatusBadge, Pill } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import { HBarChart } from '../../components/charts/Charts';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fmtDateTime, timeLeft, errMsg } from '../../utils/format';

const TONE = { met: '#4F7F5E', breached: '#A23B3B', pending: '#898B84', at_risk: '#B87333', none: '#898B84' };
const LABEL = { met: 'Met', breached: 'Breached', pending: 'On track', at_risk: 'At risk', none: '—' };
const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);

export function SlaPolicyEditor({ onSaved }) {
  const toast = useToast(); const { data, loading, error, reload } = useFetch(() => slaService.policies(), []); const [edit, setEdit] = useState(null);
  const save = async () => { try { const r = await slaService.updatePolicy(edit._id, { responseTarget: Number(edit.responseTarget), responseUnit: edit.responseUnit, resolutionTarget: Number(edit.resolutionTarget), resolutionUnit: edit.resolutionUnit, isActive: edit.isActive }); toast.success(`Saved. ${r.recalculated} open issue(s) recalculated.`); setEdit(null); reload(); onSaved && onSaved(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {data && <>
        <p className="mb-3 text-xs text-stone">{data.note}</p>
        <DataTable rows={data.items} columns={[
          { key: 'priority', header: 'Priority', render: (p) => <PriorityBadge priority={p.priority} /> },
          { key: 'r', header: 'First response target', render: (p) => `${p.responseTarget} ${p.responseUnit}` },
          { key: 'x', header: 'Resolution target', render: (p) => `${p.resolutionTarget} ${p.resolutionUnit}` },
          { key: 'a', header: 'Status', render: (p) => <Pill tone={p.isActive ? '#4F7F5E' : '#898B84'}>{p.isActive ? 'Active' : 'Inactive'}</Pill> },
          { key: 'e', header: '', render: (p) => <button className="btn-secondary btn-sm" onClick={() => setEdit({ ...p })}><Pencil size={13} />Edit</button> },
        ]} />
        <Modal open={Boolean(edit)} onClose={() => setEdit(null)} size="sm" title={edit ? `${edit.priority} priority policy` : ''} footer={<><button className="btn-secondary" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" onClick={save}>Save policy</button></>}>
          {edit && <div className="space-y-4">
            <div className="grid grid-cols-[1fr_120px] gap-3"><Field label="First response target"><Input type="number" min="1" value={edit.responseTarget} onChange={(e) => setEdit({ ...edit, responseTarget: e.target.value })} /></Field><Field label="Unit"><Select value={edit.responseUnit} onChange={(e) => setEdit({ ...edit, responseUnit: e.target.value })}><option>minutes</option><option>hours</option><option>days</option></Select></Field></div>
            <div className="grid grid-cols-[1fr_120px] gap-3"><Field label="Resolution target"><Input type="number" min="1" value={edit.resolutionTarget} onChange={(e) => setEdit({ ...edit, resolutionTarget: e.target.value })} /></Field><Field label="Unit"><Select value={edit.resolutionUnit} onChange={(e) => setEdit({ ...edit, resolutionUnit: e.target.value })}><option>minutes</option><option>hours</option><option>days</option></Select></Field></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />Policy is active</label>
            <p className="text-xs text-stone">Saving recalculates deadlines for open issues of this priority, using calendar time from each issue&apos;s creation timestamp.</p></div>}
        </Modal></>}
    </Async>
  );
}

export default function SLAMonitoring() {
  const { user } = useAuth(); const toast = useToast();
  const [range, setRange] = useState({ days: '30' }); const params = rangeParams(range);
  const { data, loading, error, reload } = useFetch(() => slaService.overview(params), [JSON.stringify(params)]);
  const cols = [
    { key: 'k', header: 'Issue', render: (i) => <Link className="link" to={`/issues/${i._id}`}>{i.issueKey}</Link> },
    { key: 't', header: 'Title', render: (i) => <span className="block max-w-xs truncate">{i.title}</span> },
    { key: 'p', header: 'Priority', render: (i) => <PriorityBadge priority={i.priority} /> },
    { key: 's', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    { key: 'r', header: 'Response', render: (i) => <Pill tone={TONE[i.sla.response]}>{LABEL[i.sla.response]}</Pill> },
    { key: 'x', header: 'Resolution', render: (i) => <Pill tone={TONE[i.sla.resolution]}>{LABEL[i.sla.resolution]}</Pill> },
    { key: 'd', header: 'Resolution due', render: (i) => <span title={fmtDateTime(i.resolutionDeadline)}>{i.resolvedAt ? `Resolved ${fmtDateTime(i.resolvedAt)}` : timeLeft(i.resolutionDeadline)}</span> },
  ];
  const scan = async () => { try { const r = await slaService.scan(); toast.success(`Scan complete. ${r.created} notification(s) created.`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <>
      <PageHeader title="SLA monitoring" description="Targets are applied by priority. Breaches are calculated on the server from stored timestamps in calendar time (24×7), never from a browser timer."
        actions={<><RangeFilter value={range} onChange={setRange} />{user.role === 'admin' && <button className="btn-secondary btn-sm" onClick={scan}>Run breach scan</button>}</>} />
      <Async loading={loading} error={error} onRetry={reload}>{data && <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Overall compliance" value={pct(data.compliance.overall)} icon={ShieldCheck} hint={`${data.compliance.evaluated} issues evaluated`} tone={data.compliance.overall !== null && data.compliance.overall < 80 ? 'text-danger' : 'text-charcoal'} />
          <StatCard label="Response compliance" value={pct(data.compliance.response)} icon={Timer} hint="first response on time" />
          <StatCard label="Resolution compliance" value={pct(data.compliance.resolution)} icon={Clock} hint="resolved on time" />
          <StatCard label="Currently breached" value={data.breached.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed').length} icon={ShieldAlert} tone="text-danger" hint="open and past deadline" />
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <ChartCard title="Compliance by priority" subtitle="Overall % per priority" height={220}><HBarChart data={data.byPriority.map((p) => ({ name: p.priority, value: p.overall || 0 }))} unit="%" max={100} color="#4F7F5E" /></ChartCard>
          <section className="card lg:col-span-2 overflow-hidden"><div className="border-b border-line px-5 py-3"><h3 className="text-sm font-bold">At risk, due within 8 hours ({data.atRisk.length})</h3></div>
            {data.atRisk.length ? <DataTable rows={data.atRisk} columns={cols} /> : <p className="p-6 text-center text-sm text-stone">Nothing is about to breach.</p>}</section>
        </div>
        <section className="card mt-5 overflow-hidden"><div className="border-b border-line px-5 py-3"><h3 className="text-sm font-bold">Breaches ({data.breached.length})</h3></div>
          {data.breached.length ? <DataTable rows={data.breached} columns={cols} /> : <p className="p-6 text-center text-sm text-stone">No SLA breaches in this period.</p>}</section>
        <section className="card mt-5"><div className="border-b border-line px-5 py-3"><h3 className="text-sm font-bold">SLA policies</h3></div><div className="p-5">{user.role === 'admin' ? <SlaPolicyEditor onSaved={reload} /> : <SlaPolicyReadOnly />}</div></section>
      </>}</Async>
    </>
  );
}
function SlaPolicyReadOnly() {
  const { data } = useFetch(() => slaService.policies(), []);
  return !data ? null : <DataTable rows={data.items} columns={[{ key: 'p', header: 'Priority', render: (p) => <PriorityBadge priority={p.priority} /> }, { key: 'r', header: 'First response', render: (p) => `${p.responseTarget} ${p.responseUnit}` }, { key: 'x', header: 'Resolution', render: (p) => `${p.resolutionTarget} ${p.resolutionUnit}` }]} />;
}
