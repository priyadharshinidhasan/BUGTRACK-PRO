export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="scroll-thin mb-5 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${value === t.value ? 'border-gold text-ink' : 'border-transparent text-stone hover:text-ink'}`}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded bg-ivory px-1.5 py-0.5 text-xs text-charcoal">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
