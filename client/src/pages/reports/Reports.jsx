import { useState } from 'react';
import { Download, Play } from 'lucide-react';
import { reportService, userService } from '../../services/resources';
import { projectService } from '../../services/projectService';
import useFetch from '../../hooks/useFetch';
import PageHeader from '../../components/common/PageHeader';
import RangeFilter, { rangeParams } from '../../components/common/RangeFilter';
import FilterSelect from '../../components/common/Select2';
import { Select, Field } from '../../components/common/FormField';
import { EmptyState, LoadingState, ErrorState } from '../../components/common/States';
import { PRIORITIES, STATUSES } from '../../constants';
import { cleanParams, errMsg, fmtDateTime } from '../../utils/format';

const TYPES = [['project', 'Project report'], ['developer_performance', 'Developer performance'], ['issue_status', 'Issue status report'], ['priority', 'Priority report'], ['sprint', 'Sprint report'], ['monthly', 'Monthly engineering report'], ['sla', 'SLA report']];
const isDate = (k) => /Deadline|created|resolved|firstResponse$/i.test(k) && k !== 'resolved';

export default function Reports() {
  const [type, setType] = useState('project'); const [range, setRange] = useState({ days: '30' }); const [f, setF] = useState({});
  const [result, setResult] = useState(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const projects = useFetch(() => projectService.list({ limit: 100 }), []);
  const users = useFetch(() => userService.list({ role: 'developer,project_manager', isActive: 'true', limit: 100 }), []);
  const params = () => cleanParams({ type, ...rangeParams(range), ...f });
  const generate = async () => { setBusy(true); setError(''); try { setResult(await reportService.generate(params())); } catch (e) { setError(errMsg(e)); } finally { setBusy(false); } };
  const render = (key, v) => (v === null || v === undefined || v === '' ? '—' : (['created', 'responseDeadline', 'firstResponse', 'resolutionDeadline'].includes(key) || (key === 'resolved' && typeof v === 'string' && v.includes('T'))) ? fmtDateTime(v) : String(v));
  return (
    <>
      <PageHeader title="Reports" description="Generate a report from live data, review it here, then export exactly what you see as CSV." />
      <div className="card card-pad mb-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="Report type"><Select value={type} onChange={(e) => { setType(e.target.value); setResult(null); }}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <div className="md:col-span-3"><p className="label">Period</p><RangeFilter value={range} onChange={setRange} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect label="All projects" value={f.project || ''} onChange={(v) => setF({ ...f, project: v })} options={(projects.data ? projects.data.items : []).map((p) => ({ value: p._id, label: p.name }))} />
          <FilterSelect label="Any developer" value={f.developer || ''} onChange={(v) => setF({ ...f, developer: v })} options={(users.data ? users.data.items : []).map((u) => ({ value: u.id, label: u.name }))} />
          <FilterSelect label="Any priority" value={f.priority || ''} onChange={(v) => setF({ ...f, priority: v })} options={PRIORITIES} />
          <FilterSelect label="Any status" value={f.status || ''} onChange={(v) => setF({ ...f, status: v })} options={STATUSES} />
          <div className="ml-auto flex gap-2"><button className="btn-primary" onClick={generate} disabled={busy}><Play size={14} />{busy ? 'Generating…' : 'Generate report'}</button>
            <a className="btn-secondary" href={reportService.exportUrl(params())} download><Download size={14} />Export CSV</a></div>
        </div>
      </div>
      {busy ? <LoadingState label="Generating report…" /> : error ? <ErrorState message={error} onRetry={generate} /> : !result ? <div className="card"><EmptyState title="Choose a report and generate it" message="Results appear here. The CSV export uses the same filters." /></div> : (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3"><h3 className="text-sm font-bold">{TYPES.find((t) => t[0] === result.type)[1]}</h3><span className="text-xs text-stone">{result.count} row{result.count === 1 ? '' : 's'} · generated {fmtDateTime(result.generatedAt)}</span></div>
          {!result.rows.length ? <EmptyState title="No data for these filters" message="Try a longer period or clear a filter." /> : (
            <div className="scroll-thin overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr>{result.columns.map((c) => <th key={c.key} className="th">{c.label}</th>)}</tr></thead>
              <tbody>{result.rows.map((r, i) => <tr key={i}>{result.columns.map((c) => <td key={c.key} className="td">{isDate(c.key) || ['created', 'firstResponse'].includes(c.key) ? render(c.key, r[c.key]) : r[c.key] === '' || r[c.key] == null ? '—' : String(r[c.key])}</td>)}</tr>)}</tbody></table></div>)}
        </div>
      )}
    </>
  );
}
