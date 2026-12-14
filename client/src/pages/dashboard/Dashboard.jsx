import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FolderKanban, FolderCheck, Bug, CircleDot, Hammer, Eye, CheckCircle2, Flame, AlarmClock, RefreshCw } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { dashboardService } from '../../services/dashboardService';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import ChartCard from '../../components/common/ChartCard';
import RangeFilter, { rangeParams } from '../../components/common/RangeFilter';
import ListCard from '../../components/common/ListCard';
import IssueMini from '../../components/issues/IssueMini';
import ActivityItem from '../../components/common/ActivityItem';
import { ProjectStatusBadge } from '../../components/common/Badges';
import { LoadingState, ErrorState } from '../../components/common/States';
import { CreatedResolvedChart, MonthlyChart, PriorityDonut, StatusDonut, HBarChart, WorkloadChart, TrendLine } from '../../components/charts/Charts';
import { fmtDate } from '../../utils/format';

export default function Dashboard() {
  const [range, setRange] = useState({ days: '30' });
  const params = rangeParams(range);
  const key = JSON.stringify(params);
  const nav = useNavigate();
  const overview = useFetch(() => dashboardService.overview(params), [key]);
  const trends = useFetch(() => dashboardService.trends(params), [key]);
  const workload = useFetch(() => dashboardService.workload(), []);

  if (overview.error) return <ErrorState message={overview.error} onRetry={overview.reload} />;
  const k = overview.data && overview.data.kpis;
  const o = overview.data; const t = trends.data;
  const go = (qs) => () => nav(`/issues?${qs}`);

  return (
    <>
      <PageHeader title="Dashboard" description="Live engineering overview calculated from your project data."
        actions={<><RangeFilter value={range} onChange={setRange} /><button className="btn-secondary btn-sm" onClick={() => { overview.reload(); trends.reload(); workload.reload(); }} aria-label="Refresh"><RefreshCw size={14} /></button></>} />
      {!k ? <LoadingState /> : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label="Total projects" value={k.totalProjects} icon={FolderKanban} hint="in your scope" onClick={() => nav('/projects')} />
            <StatCard label="Active projects" value={k.activeProjects} icon={FolderCheck} hint={`${k.totalProjects - k.activeProjects} not active`} onClick={() => nav('/projects')} />
            <StatCard label="Total issues" value={k.totalIssues} icon={Bug} trend={k.trends.created} hint={`${k.trends.createdInRange} created in range`} onClick={go('')} />
            <StatCard label="Open issues" value={k.openIssues} icon={CircleDot} hint="waiting to be picked up" onClick={go('status=Open')} />
            <StatCard label="In progress" value={k.inProgress} icon={Hammer} hint="being worked on" onClick={go('status=In Progress')} />
            <StatCard label="Under review" value={k.inReview} icon={Eye} hint="awaiting verification" onClick={go('status=In Review')} />
            <StatCard label="Resolved" value={k.resolved} icon={CheckCircle2} trend={k.trends.resolved} hint={`${k.trends.resolvedInRange} resolved in range`} tone="text-success" onClick={go('status=Resolved,Closed')} />
            <StatCard label="Critical open" value={k.critical} icon={Flame} tone={k.critical ? 'text-danger' : 'text-charcoal'} hint="need immediate attention" onClick={go('priority=Critical&status=Open,In Progress,In Review')} />
            <StatCard label="Overdue" value={k.overdue} icon={AlarmClock} tone={k.overdue ? 'text-danger' : 'text-charcoal'} hint="past their due date" onClick={go('overdue=true')} />
          </div>

          {trends.error ? <div className="card mt-6"><ErrorState message={trends.error} onRetry={trends.reload} /></div> : !t ? <LoadingState /> : (
            <div className="mt-6 grid gap-4 lg:grid-cols-6">
              <ChartCard className="lg:col-span-4" title="Issues created vs resolved" subtitle={`By ${t.createdVsResolved.unit}, selected range`}><CreatedResolvedChart data={t.createdVsResolved.series} /></ChartCard>
              <ChartCard className="lg:col-span-2" title="Distribution by priority"><PriorityDonut data={t.byPriority} /></ChartCard>
              <ChartCard className="lg:col-span-3" title="Monthly issue trends" subtitle="Last 6 months"><MonthlyChart data={t.monthly} /></ChartCard>
              <ChartCard className="lg:col-span-3" title="Distribution by status"><StatusDonut data={t.byStatus} /></ChartCard>
              <ChartCard className="lg:col-span-2" title="Project completion" subtitle="Resolved or closed issues"><HBarChart data={t.projectCompletion} dataKey="completion" nameKey="projectKey" unit="%" max={100} /></ChartCard>
              <ChartCard className="lg:col-span-2" title="Developer workload" subtitle="Open issues per assignee">{workload.data ? <WorkloadChart data={workload.data.items} /> : <LoadingState />}</ChartCard>
              <ChartCard className="lg:col-span-2" title="Resolution trend" subtitle="Average hours to resolve"><TrendLine data={t.resolutionTrend} lines={[['avgHours', 'Avg hours', '#303632']]} /></ChartCard>
            </div>
          )}

          <div className="mt-6 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <ListCard title="My assigned issues" count={o.myAssignedIssues.length} empty="No issues assigned to you">{o.myAssignedIssues.map((i) => <IssueMini key={i._id} issue={i} showDue />)}</ListCard>
            <ListCard title="Upcoming deadlines" count={o.upcomingDeadlines.length} empty="No deadlines in the next 7 days">{o.upcomingDeadlines.map((i) => <IssueMini key={i._id} issue={i} showDue showAssignee />)}</ListCard>
            <ListCard title="Critical issue alerts" count={o.criticalAlerts.length} empty="No open critical issues">{o.criticalAlerts.map((i) => <IssueMini key={i._id} issue={i} showAssignee />)}</ListCard>
            <ListCard title="Overdue tasks" count={o.overdueTasks.length} empty="Nothing is overdue">{o.overdueTasks.map((i) => <IssueMini key={i._id} issue={i} showDue showAssignee />)}</ListCard>
            <ListCard title="Recently updated projects" count={o.recentProjects.length} empty="No projects yet" action={<Link to="/projects" className="text-xs link">All projects</Link>}>
              {o.recentProjects.map((p) => (
                <Link key={p._id} to={`/projects/${p._id}`} className="block rounded px-2 py-2.5 hover:bg-ivory">
                  <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-medium">{p.name}</p><ProjectStatusBadge status={p.status} /></div>
                  <div className="mt-2 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded bg-ivory"><div className="h-full rounded bg-gold" style={{ width: `${p.progress}%` }} /></div><span className="w-9 text-right text-xs text-stone">{p.progress}%</span></div>
                  <p className="mt-1 text-xs text-stone">{p.endDate ? `Due ${fmtDate(p.endDate)}` : 'No deadline'} · {p.stats.openIssues} open</p>
                </Link>
              ))}
            </ListCard>
            <ListCard title="Recent activity" count={o.recentActivity.length} empty="No activity recorded yet" action={<Link to="/activity" className="text-xs link">View all</Link>}>
              <ul className="divide-y divide-line/60 px-2">{o.recentActivity.map((a) => <ActivityItem key={a._id} item={a} />)}</ul>
            </ListCard>
          </div>
        </>
      )}
    </>
  );
}
