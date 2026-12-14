import { ChevronLeft, ChevronRight } from 'lucide-react';
export default function Pagination({ pagination, onChange }) {
  if (!pagination || pagination.total === 0) return null;
  const { page, pages, total, limit } = pagination;
  const from = (page - 1) * limit + 1; const to = Math.min(page * limit, total);
  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-stone sm:flex-row">
      <span>Showing {from}–{to} of {total}</span>
      <div className="flex items-center gap-1">
        <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={14} /></button>
        <span className="px-2">Page {page} of {pages}</span>
        <button className="btn-secondary btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={14} /></button>
      </div>
    </div>
  );
}
