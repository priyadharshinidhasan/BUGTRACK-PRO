import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, LogOut, UserRound, Settings, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../constants';
import Avatar from '../common/Avatar';
import GlobalSearch from './GlobalSearch';
import NotificationDropdown from '../notifications/NotificationDropdown';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null); const nav = useNavigate();
  useEffect(() => { const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false); document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const signOut = async () => { await logout(); nav('/login'); };
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
      <button className="rounded p-2 text-charcoal hover:bg-black/5 lg:hidden" onClick={onMenu} aria-label="Open menu"><Menu size={20} /></button>
      <GlobalSearch />
      <div className="ml-auto flex items-center gap-1">
        <NotificationDropdown />
        <div ref={ref} className="relative">
          <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded py-1 pl-1 pr-2 hover:bg-black/5" aria-expanded={open} aria-label="Account menu">
            <Avatar user={user} size="md" />
            <span className="hidden text-left leading-tight md:block"><span className="block text-[13px] font-semibold">{user.name}</span><span className="block text-xs text-stone">{ROLE_LABELS[user.role]}</span></span>
            <ChevronDown size={14} className="hidden text-stone md:block" />
          </button>
          {open && (
            <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-pop">
              <div className="border-b border-line px-4 py-2.5"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-stone">{user.email}</p></div>
              <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-ivory"><UserRound size={15} />My profile</Link>
              <Link to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-ivory"><Settings size={15} />Settings</Link>
              <button onClick={signOut} className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-danger hover:bg-ivory"><LogOut size={15} />Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
