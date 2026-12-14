import { Link } from 'react-router-dom';
import { PriorityBadge } from '../common/Badges';
import Avatar from '../common/Avatar';
import { fmtDate, timeLeft } from '../../utils/format';

export default function IssueMini({ issue, showDue, showAssignee }) {
  const overdue = issue.dueDate && new Date(issue.dueDate) < new Date() && !['Resolved', 'Closed'].includes(issue.status);
  return (
    <Link to={`/issues/${issue._id}`} className="flex items-center gap-3 rounded px-2 py-2 hover:bg-ivory">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{issue.title}</p>
        <p className="text-xs text-stone">{issue.issueKey}{issue.project && issue.project.projectKey ? ` · ${issue.project.name}` : ''}</p>
      </div>
      {showDue && issue.dueDate && <span className={`shrink-0 text-xs ${overdue ? 'font-medium text-danger' : 'text-stone'}`} title={fmtDate(issue.dueDate)}>{timeLeft(issue.dueDate)}</span>}
      {showAssignee && issue.assignee && <Avatar user={issue.assignee} size="xs" />}
      <PriorityBadge priority={issue.priority} />
    </Link>
  );
}
