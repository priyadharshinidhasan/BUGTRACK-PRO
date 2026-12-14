import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FolderKanban, Bug, User, Rocket } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { searchService } from '../../services/resources';

export default function GlobalSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const dq = useDebounce(q, 250);
  const nav = useNavigate();
  const ref = useRef(null); const input = useRef(null);

  useEffect(() => {
    if (dq.trim().length < 2) { setRes(null); return; }
    let live = true;
    searchService.search(dq.trim()).then((d) => { if (live) { setRes(d); setError(''); } }).catch((e) => live && setError(e.userMessage));
    // eslint-disable-next-line consistent-return
    return () => { live = false; };
  }, [dq]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName);
      if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); input.current && input.current.focus(); }
      if (e.key === 'Escape') { setOpen(false); input.current && input.current.blur(); }
    };
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('mousedown', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick); };
  }, []);

  const go = (path) => { setOpen(false); setQ(''); nav(path); };
  const groups = res ? [
    { title: 'Issues', icon: Bug, items: res.issues.map((i) => ({ id: i._id, label: `${i.issueKey} · ${i.title}`, sub: i.status, to: `/issues/${i._id}` })) },
    { title: 'Projects', icon: FolderKanban, items: res.projects.map((p) => ({ id: p._id, label: p.name, sub: p.projectKey, to: `/projects/${p._id}` })) },
    { title: 'Team members', icon: User, items: res.users.map((u) => ({ id: u._id, label: u.name, sub: u.email, to: `/team?q=${encodeURIComponent(u.name)}` })) },
    { title: 'Releases', icon: Rocket, items: res.releases.map((r) => ({ id: r._id, label: `${r.version}${r.name ? ` · ${r.name}` : ''}`, sub: r.status, to: `/releases/${r._id}` })) },
  ].filter((g) => g.items.length) : [];

  return (
    <div ref={ref} className="relative w-full max-w-md">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone" />
      <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} className="input pl-9 pr-12" placeholder="Search issues, projects, people" aria-label="Global search" />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-ivory px-1.5 text-[10px] text-stone sm:block">/</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-white shadow-pop">
          {error && <p className="p-4 text-sm text-danger">{error}</p>}
          {!error && res && !groups.length && <p className="p-4 text-sm text-stone">No results for &ldquo;{q}&rdquo;.</p>}
          {!error && !res && <p className="p-4 text-sm text-stone">Searching…</p>}
          {groups.map((g) => (
            <div key={g.title} className="border-b border-line/70 py-1.5 last:border-0">
              <p className="px-4 py-1 text-xs font-medium text-stone">{g.title}</p>
              {g.items.map((it) => (
                <button key={it.id} onClick={() => go(it.to)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-ivory">
                  <g.icon size={14} className="shrink-0 text-gold" /><span className="flex-1 truncate text-sm">{it.label}</span><span className="text-xs text-stone">{it.sub}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
