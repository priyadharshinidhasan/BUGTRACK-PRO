import { TrendingUp, TrendingDown } from 'lucide-react';

export default function StatCard({ label, value, icon: Icon, hint, trend, tone = 'text-charcoal', onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`card card-pad text-left ${onClick ? 'transition-colors hover:border-gold' : ''}`}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-stone">{label}</p>
        {Icon && <span className="flex h-8 w-8 items-center justify-center rounded bg-ivory text-charcoal"><Icon size={16} /></span>}
      </div>
      <p className={`mt-2 font-display text-3xl font-extrabold ${tone}`}>{value}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-stone">
        {trend !== undefined && trend !== null && (
          <span className={`inline-flex items-center gap-0.5 font-medium ${trend >= 0 ? 'text-success' : 'text-danger'}`}>{trend >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(trend)}%</span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </Tag>
  );
}
