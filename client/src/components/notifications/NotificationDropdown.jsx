import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationService } from '../../services/resources';
import { useNotifications } from '../../context/NotificationContext';
import { timeAgo } from '../../utils/format';
import { notificationLink } from '../../utils/notificationLink';
import { LoadingState } from '../common/States';

export default function NotificationDropdown() {
  const { unreadCount, refresh } = useNotifications();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const ref = useRef(null); const nav = useNavigate();

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, []);
  useEffect(() => {
    if (!open) return;
    setItems(null); setError('');
    notificationService.list({ limit: 8 }).then((d) => setItems(d.items)).catch((e) => setError(e.userMessage));
  }, [open]);

  const openOne = async (n) => { setOpen(false); if (!n.isRead) { await notificationService.read(n._id).catch(() => {}); refresh(); } nav(notificationLink(n)); };
  const readAll = async () => { await notificationService.readAll(); setItems((s) => s && s.map((n) => ({ ...n, isRead: true }))); refresh(); };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative rounded p-2 text-charcoal hover:bg-black/5" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={open}>
        <Bell size={18} />
        {unreadCount > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-obsidian">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(380px,calc(100vw-1.5rem))] overflow-hidden rounded-lg border border-line bg-white shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-bold">Notifications</p>
            <button onClick={readAll} disabled={!unreadCount} className="flex items-center gap-1 text-xs text-charcoal hover:text-ink disabled:opacity-40"><CheckCheck size={14} />Mark all read</button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {error && <p className="p-4 text-sm text-danger">{error}</p>}
            {!items && !error && <LoadingState className="py-8" />}
            {items && !items.length && <p className="p-6 text-center text-sm text-stone">You&apos;re all caught up.</p>}
            {items && items.map((n) => (
              <button key={n._id} onClick={() => openOne(n)} className={`flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left hover:bg-ivory ${n.isRead ? '' : 'bg-softgold/20'}`}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-gold'}`} />
                <span className="min-w-0 flex-1"><span className="block text-sm text-ink">{n.message}</span><span className="text-xs text-stone">{timeAgo(n.createdAt)}</span></span>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-xs font-medium text-charcoal hover:bg-ivory">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
