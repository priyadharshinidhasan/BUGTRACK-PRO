import { useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { analyticsService, userService } from '../../services/resources';
import { projectService } from '../../services/projectService';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import ChartCard from '../../components/common/ChartCard';
import RangeFilter, { rangeParams } from '../../components/common/RangeFilter';
import FilterSelect from '../../components/common/Select2';
import { LoadingState, ErrorState } from '../../components/common/States';
import { CreatedResolvedChart, PriorityDonut, StatusDonut, DonutChart, HBarChart, WorkloadChart, TrendLine, MonthlyChart } from '../../components/charts/Charts';
import { PRIORITIES, STATUSES } from '../../constants';
import { cleanParams } from '../../utils/format';

const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);

export default function Analytics() {
  const [range, setRange] = useState({ days: '30' }); const [f, setF] = useState({});
  const params = cleanParams({ ...rangeParams(range), ...f }); const key = JSON.stringify(params);
  const projects = useFetch(() => projectService.list({ limit: 100 }), []);
  const users = useFetch(() => userService.list({ role: 'developer,project_manager', isActive: 'true', limit: 100 }), []);
  const ov = useFetch(() => analyticsService.overview(params), [key]);
  const is = useFetch(() => analyticsService.issues(params), [key]);
  const wl = useFetch(() => analyticsService.workload(params), [key]);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const o = ov.data; const i = is.data;
  return (
    <>
      <PageHeader title="Analytics" description="Aggregated from live data in MongoDB. Filters apply to every chart on this page." actions={<RangeFilter value={range} onChange={setRange} />} />
      <div className="mb-5 flex flex-wrap gap-2">
        <FilterSelect label="All projects" value={f.project || ''} onChange={set('project')} options={(projects.data ? projects.data.items : []).map((p) => ({ value: p._id, label: p.name }))} />
        <FilterSelect label="Any developer" value={f.developer || ''} onChange={set('developer')} options={(users.data ? users.data.items : []).map((u) => ({ value: u.id, label: u.name }))} />
        <FilterSelect label="Any priority" value={f.priority || ''} onChange={set('priority')} options={PRIORITIES} />
        <FilterSelect label="Any status" value={f.status || ''} onChange={set('status')} options={STATUSES} />
        {Object.keys(cleanParams(f)).length > 0 && <button className="btn-ghost btn-sm" onClick={() => setF({})}>Clear filters</button>}
      </div>
      {(ov.error || is.error) ? <ErrorState message={ov.error || is.error} onRetry={() => { ov.reload(); is.reload(); }} /> : !o || !i ? <LoadingState /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Created" value={o.totals.created} hint="in range" /><StatCard label="Resolved" value={o.totals.resolved} hint="in range" tone="text-success" />
            <StatCard label="Avg resolution" value={o.avgResolution.hours != null ? `${o.avgResolution.hours}h` : '—'} hint={`${o.avgResolution.sample} resolved issues`} />
            <StatCard label="Reopened" value={o.reopenRate.percent != null ? `${o.reopenRate.percent}%` : '—'} hint={`${o.reopenRate.reopened} of ${o.reopenRate.resolvedEver}`} />
            <StatCard label="Sprint completion" value={pct(o.sprintCompletion.percent)} hint="avg of completed sprints" />
            <StatCard label="SLA compliance" value={pct(o.slaCompliance.overall)} hint={`${o.slaCompliance.evaluated} evaluated`} />
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-6">
            <ChartCard className="lg:col-span-4" title="Issues created and resolved over time" subtitle={`By ${i.createdVsResolved.unit}`}><CreatedResolvedChart data={i.createdVsResolved.series} /></ChartCard>
            <ChartCard className="lg:col-span-2" title="Priority distribution"><PriorityDonut data={i.byPriority} /></ChartCard>
            <ChartCard className="lg:col-span-2" title="Type distribution"><DonutChart data={i.byType} /></ChartCard>
            <ChartCard className="lg:col-span-2" title="Status distribution"><StatusDonut data={i.byStatus} /></ChartCard>
            <ChartCard className="lg:col-span-2" title="Project completion"><HBarChart data={i.projectCompletion} dataKey="completion" nameKey="projectKey" unit="%" max={100} /></ChartCard>
            <ChartCard className="lg:col-span-3" title="Average resolution time" subtitle="Hours, by period resolved"><TrendLine data={i.resolutionTrend} lines={[['avgHours', 'Avg hours', '#303632']]} /></ChartCard>
            <ChartCard className="lg:col-span-3" title="Critical issue trend" subtitle="Critical issues created per month"><MonthlyChart data={i.criticalTrend.map((m) => ({ ...m, label: m.month }))} series={[['critical', 'Critical', '#A23B3B']]} /></ChartCard>
            <ChartCard className="lg:col-span-3" title="Developer workload" subtitle="Open issues, critical highlighted" height={280}>{wl.data ? <WorkloadChart data={wl.data.items} /> : <LoadingState />}</ChartCard>
            <ChartCard className="lg:col-span-3" title="Sprint completion" subtitle="Last completed sprints" height={280}><HBarChart data={o.sprintCompletion.sprints} dataKey="percent" nameKey="name" unit="%" max={100} color="#4F7F5E" /></ChartCard>
          </div>
        </>
      )}
    </>
  );
}
