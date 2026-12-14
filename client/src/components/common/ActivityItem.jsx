import Avatar from './Avatar';
import { timeAgo } from '../../utils/format';

export default function ActivityItem({ item }) {
  return (
    <li className="flex gap-3 py-2.5">
      <Avatar user={item.actor || { name: 'System' }} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink"><span className="font-semibold">{item.actor ? item.actor.name : 'System'}</span> <span className="text-charcoal">{item.summary || item.action}</span></p>
        <p className="text-xs text-stone">{timeAgo(item.createdAt)}{item.project ? ` · ${item.project.name}` : ''}</p>
      </div>
    </li>
  );
}
