export default function ChartCard({ title, subtitle, actions, children, className = '', height = 260 }) {
  return (
    <section className={`card card-pad ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div><h3 className="text-sm font-bold">{title}</h3>{subtitle && <p className="mt-0.5 text-xs text-stone">{subtitle}</p>}</div>
        {actions}
      </div>
      <div style={{ height }}>{children}</div>
    </section>
  );
}
