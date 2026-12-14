import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck, Bell } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { notificationService } from '../../services/resources';
import { useNotifications } from '../../context/NotificationContext';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import Avatar from '../../components/common/Avatar';
import { Async } from '../../components/common/States';
import { notificationLink } from '../../utils/notificationLink';
import { timeAgo } from '../../utils/format';

export default function Notifications() {
  const [unread, setUnread] = useState(false); const [page, setPage] = useState(1);
  const { refresh } = useNotifications(); const nav = useNavigate();
  const { data, loading, error, reload } = useFetch(() => notificationService.list({ page, limit: 20, ...(unread ? { unread: 'true' } : {}) }), [page, unread]);
  const open = async (n) => { if (!n.isRead) { await notificationService.read(n._id).catch(() => {}); refresh(); } nav(notificationLink(n)); };
  const readAll = async () => { await notificationService.readAll(); await reload(); refresh(); };
  return (
    <>
      <PageHeader title="Notifications" description="Everything that needs your attention, with full history."
        actions={<><div className="inline-flex overflow-hidden rounded border border-line bg-white" role="group">{[[false, 'All'], [true, 'Unread']].map(([v, l]) => <button key={l} onClick={() => { setUnread(v); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium ${unread === v ? 'bg-obsidian text-ivory' : 'hover:bg-ivory'}`}>{l}</button>)}</div>
          <button className="btn-secondary btn-sm" onClick={readAll}><CheckCheck size={14} />Mark all as read</button></>} />
      <div className="card overflow-hidden">
        <Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ icon: Bell, title: unread ? 'No unread notifications' : 'No notifications yet', message: 'Assignments, mentions, status changes and SLA alerts will appear here.' }}>
          {data && <><ul>{data.items.map((n) => (
            <li key={n._id}><button onClick={() => open(n)} className={`flex w-full items-start gap-3 border-b border-line/70 px-5 py-3.5 text-left hover:bg-ivory ${n.isRead ? '' : 'bg-softgold/20'}`}>
              <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-line' : 'bg-gold'}`} />
              {n.actor ? <Avatar user={n.actor} size="sm" /> : <span className="h-7 w-7 rounded-full bg-ivory" />}
              <span className="min-w-0 flex-1"><span className="block text-sm text-ink">{n.message}</span><span className="text-xs text-stone">{n.type.replace(/_/g, ' ')} · {timeAgo(n.createdAt)}</span></span>
            </button></li>))}</ul><Pagination pagination={data.pagination} onChange={setPage} /></>}
        </Async>
      </div>
    </>
  );
}
