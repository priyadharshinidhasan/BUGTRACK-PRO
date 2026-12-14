import { NavLink } from 'react-router-dom';
import { X, Settings } from 'lucide-react';
import { NAV } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import Logo from './Logo';

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  // Non-admins still get Settings (profile, password, notification preferences) under Overview.
  const sections = NAV.filter((s) => !s.roles || s.roles.includes(user.role))
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.roles || i.roles.includes(user.role)) }));
  if (user.role !== 'admin') sections[0].items = [...sections[0].items, { to: '/settings', label: 'Settings', icon: Settings }];
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-obsidian/60 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-obsidian text-ivory transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`} aria-label="Primary">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Logo />
          <button className="text-stone hover:text-ivory lg:hidden" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <nav className="scroll-thin flex-1 overflow-y-auto px-3 py-4">
          {sections.map((s) => (
            <div key={s.section} className="mb-5">
              <p className="mb-1.5 px-3 text-xs font-medium text-stone">{s.section}</p>
              {s.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={onClose}
                  className={({ isActive }) => `group relative mb-0.5 flex items-center gap-3 rounded px-3 py-2 text-[13px] transition-colors ${isActive ? 'bg-charcoal text-ivory' : 'text-ivory/70 hover:bg-white/5 hover:text-ivory'}`}>
                  {({ isActive }) => (<>
                    {isActive && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded bg-gold" />}
                    <Icon size={16} className={isActive ? 'text-gold' : 'text-stone group-hover:text-softgold'} />
                    <span className="flex-1 truncate">{label}</span>
                    {to === '/notifications' && unreadCount > 0 && <span className="rounded-full bg-gold px-1.5 text-[10px] font-bold text-obsidian">{unreadCount > 99 ? '99+' : unreadCount}</span>}
                  </>)}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-5 py-3 text-xs text-stone">Engineering Clarity. Faster Resolution.</div>
      </aside>
    </>
  );
}
