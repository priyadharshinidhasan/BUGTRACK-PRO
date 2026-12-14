// Small helper for filter dropdowns: <FilterSelect label="Status" value onChange options />
export default function FilterSelect({ label, value, onChange, options, className = '' }) {
  return (
    <select className={`input w-auto min-w-[8.5rem] py-1.5 ${className}`} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}
