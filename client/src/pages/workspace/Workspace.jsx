import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { issueService } from '../../services/issueService';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../constants';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import ListCard from '../../components/common/ListCard';
import IssueMini from '../../components/issues/IssueMini';
import ActivityItem from '../../components/common/ActivityItem';
import IssueModal from '../../components/issues/IssueModal';
import { LoadingState, ErrorState } from '../../components/common/States';
import { activityService } from '../../services/resources';
import { ListChecks, Hammer, Eye, AlarmClock } from 'lucide-react';

const FILTERS = [['all', 'All'], ['today', 'Today'], ['week', 'This week'], ['overdue', 'Overdue'], ['completed', 'Completed']];
const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

export default function Workspace() {
  const { user } = useAuth(); const nav = useNavigate();
  const [filter, setFilter] = useState('all'); const [showNew, setShowNew] = useState(false);
  const mine = useFetch(() => issueService.list({ assignee: 'me', limit: 100, sort: '-updatedAt' }), []);
  const created = useFetch(() => issueService.list({ reporter: 'me', limit: 50, sort: '-createdAt' }), []);
  const act = useFetch(() => activityService.list({ actor: user.id, limit: 8 }), []);

  const view = useMemo(() => {
    const items = (mine.data && mine.data.items) || []; const now = new Date(); const today = endOfDay(now); const week = endOfDay(new Date(now.getTime() + 7 * 864e5));
    const open = items.filter((i) => !['Resolved', 'Closed'].includes(i.status));
    const byFilter = { all: open, today: open.filter((i) => i.dueDate && new Date(i.dueDate) <= today && new Date(i.dueDate) >= new Date(now.setHours(0, 0, 0, 0))), week: open.filter((i) => i.dueDate && new Date(i.dueDate) <= week && new Date(i.dueDate) >= new Date(new Date().setHours(0, 0, 0, 0))), overdue: items.filter((i) => i.isOverdue), completed: items.filter((i) => ['Resolved', 'Closed'].includes(i.status)) };
    return {
      list: byFilter[filter], open: open.filter((i) => i.status === 'Open'), inProgress: open.filter((i) => i.status === 'In Progress'), review: items.filter((i) => i.status === 'In Review'),
      overdue: byFilter.overdue, upcoming: open.filter((i) => i.dueDate && !i.isOverdue).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 6), recent: items.slice(0, 6),
    };
  }, [mine.data, filter]);

  const roleNote = { developer: 'Your assigned issues and what is waiting for review.', qa: 'Issues you reported and fixes waiting for your verification.', project_manager: 'What is on your plate across your projects.', admin: 'Your personal queue across the organisation.' }[user.role];
  if (mine.error) return <ErrorState message={mine.error} onRetry={mine.reload} />;
  if (!mine.data) return <LoadingState />;

  return (
    <>
      <PageHeader title="My workspace" description={roleNote} actions={can(user, 'issue:create') && <button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={16} />Report an issue</button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open tasks" value={view.open.length} icon={ListChecks} hint="not started" />
        <StatCard label="In progress" value={view.inProgress.length} icon={Hammer} hint="you are working on" />
        <StatCard label={user.role === 'qa' ? 'Pending verification' : 'Pending reviews'} value={view.review.length} icon={Eye} hint="in review" />
        <StatCard label="Overdue" value={view.overdue.length} icon={AlarmClock} tone={view.overdue.length ? 'text-danger' : 'text-charcoal'} hint="past due date" />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ListCard title="My assigned issues" count={view.list.length} empty="Nothing matches this filter" action={
            <div className="inline-flex overflow-hidden rounded border border-line" role="group" aria-label="Filter">{FILTERS.map(([v, l]) => <button key={v} onClick={() => setFilter(v)} className={`px-2.5 py-1 text-xs font-medium ${filter === v ? 'bg-obsidian text-ivory' : 'hover:bg-ivory'}`}>{l}</button>)}</div>}>
            {view.list.map((i) => <IssueMini key={i._id} issue={i} showDue />)}
          </ListCard>
        </div>
        <ListCard title="Upcoming deadlines" count={view.upcoming.length} empty="No upcoming deadlines">{view.upcoming.map((i) => <IssueMini key={i._id} issue={i} showDue />)}</ListCard>
        <ListCard title="Issues created by me" count={created.data ? created.data.items.length : undefined} empty="You have not reported any issues">{created.data ? created.data.items.slice(0, 6).map((i) => <IssueMini key={i._id} issue={i} showAssignee />) : <LoadingState className="py-6" />}</ListCard>
        <ListCard title="Recently updated" count={view.recent.length} empty="No recent updates">{view.recent.map((i) => <IssueMini key={i._id} issue={i} />)}</ListCard>
        <ListCard title="My activity" count={act.data ? act.data.items.length : undefined} empty="No activity yet">{act.data ? <ul className="divide-y divide-line/60 px-2">{act.data.items.map((a) => <ActivityItem key={a._id} item={a} />)}</ul> : <LoadingState className="py-6" />}</ListCard>
      </div>
      <IssueModal open={showNew} onClose={() => setShowNew(false)} onSaved={(i) => nav(`/issues/${i._id}`)} />
    </>
  );
}
