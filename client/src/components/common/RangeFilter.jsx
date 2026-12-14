const OPTIONS = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['custom', 'Custom']];

// value: { days: '30' | 'custom', from, to }
export default function RangeFilter({ value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex overflow-hidden rounded border border-line bg-white" role="group" aria-label="Date range">
        {OPTIONS.map(([v, l]) => (
          <button key={v} onClick={() => onChange({ ...value, days: v })} className={`px-3 py-1.5 text-xs font-medium transition-colors ${value.days === v ? 'bg-obsidian text-ivory' : 'text-charcoal hover:bg-ivory'}`}>{l}</button>
        ))}
      </div>
      {value.days === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input type="date" className="input w-auto py-1.5" aria-label="From date" value={value.from || ''} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          <span className="text-stone">to</span>
          <input type="date" className="input w-auto py-1.5" aria-label="To date" value={value.to || ''} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
        </div>
      )}
    </div>
  );
}
export const rangeParams = (r) => (r.days === 'custom' ? (r.from ? { from: r.from, ...(r.to ? { to: r.to } : {}) } : { days: 30 }) : { days: r.days });
