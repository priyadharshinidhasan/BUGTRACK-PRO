import { useEffect, useState } from 'react';
import { Bookmark, X, Save } from 'lucide-react';
import FilterSelect from '../common/Select2';
import SearchBar from '../common/SearchBar';
import { STATUSES, PRIORITIES, ISSUE_TYPES } from '../../constants';
import { projectService } from '../../services/projectService';
import { userService, searchService } from '../../services/resources';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/format';

// Controlled filter bar. `filters` is a flat object of strings (comma-separated for multi-values).
export default function IssueFilters({ filters, onChange, showProject = true, saved = true, extra }) {
  const [projects, setProjects] = useState([]); const [users, setUsers] = useState([]); const [savedList, setSavedList] = useState([]);
  const toast = useToast();
  const set = (k) => (v) => onChange({ ...filters, [k]: v });
  useEffect(() => {
    projectService.list({ limit: 100 }).then((d) => setProjects(d.items)).catch(() => {});
    userService.list({ isActive: 'true', limit: 200 }).then((d) => setUsers(d.items)).catch(() => {});
    if (saved) searchService.savedFilters().then((d) => setSavedList(d.items)).catch(() => {});
  }, [saved]);
  const active = Object.entries(filters).filter(([k, v]) => v && !['page', 'limit', 'sort'].includes(k));
  const save = async () => {
    const name = window.prompt('Name this filter');
    if (!name) return;
    try { const f = Object.fromEntries(active.map(([k, v]) => [k, String(v)])); const d = await searchService.saveFilter({ name, filters: f }); setSavedList((s) => [...s, d.filter]); toast.success('Filter saved'); } catch (e) { toast.error(errMsg(e)); }
  };
  const remove = async (f) => { try { await searchService.deleteFilter(f.id); setSavedList((s) => s.filter((x) => x.id !== f.id)); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBar className="w-full sm:w-64" value={filters.q || ''} onChange={set('q')} placeholder="Search issues" />
        {showProject && <FilterSelect label="All projects" value={filters.project || ''} onChange={set('project')} options={projects.map((p) => ({ value: p._id, label: `${p.projectKey} · ${p.name}` }))} />}
        <FilterSelect label="Any status" value={filters.status || ''} onChange={set('status')} options={STATUSES} />
        <FilterSelect label="Any priority" value={filters.priority || ''} onChange={set('priority')} options={PRIORITIES} />
        <FilterSelect label="Any type" value={filters.type || ''} onChange={set('type')} options={ISSUE_TYPES} />
        <FilterSelect label="Any assignee" value={filters.assignee || ''} onChange={set('assignee')} options={[{ value: 'me', label: 'Assigned to me' }, { value: 'unassigned', label: 'Unassigned' }, ...users.map((u) => ({ value: u._id || u.id, label: u.name }))]} />
        {extra}
        {active.length > 0 && <>
          <button className="btn-ghost btn-sm" onClick={() => onChange({})}><X size={14} />Clear</button>
          {saved && <button className="btn-secondary btn-sm" onClick={save}><Save size={14} />Save filter</button>}
        </>}
      </div>
      {saved && savedList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs"><Bookmark size={13} className="text-gold" /><span className="text-stone">Saved filters</span>
          {savedList.map((f) => (
            <span key={f.id} className="inline-flex items-center overflow-hidden rounded border border-line bg-white">
              <button className="px-2 py-1 hover:bg-ivory" onClick={() => onChange(f.filters)}>{f.name}</button>
              <button className="border-l border-line px-1.5 py-1 text-stone hover:text-danger" onClick={() => remove(f)} aria-label={`Delete saved filter ${f.name}`}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
