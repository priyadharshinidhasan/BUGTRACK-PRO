import { Loader2, AlertTriangle, Inbox } from 'lucide-react';

export function LoadingState({ label = 'Loading…', className = '' }) {
  return <div className={`flex items-center justify-center gap-2 py-16 text-sm text-stone ${className}`} role="status"><Loader2 size={18} className="animate-spin text-gold" />{label}</div>;
}
export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center" role="alert">
      <AlertTriangle size={26} className="text-danger" />
      <div><p className="font-medium text-ink">We couldn&apos;t load this</p><p className="mt-0.5 text-sm text-stone">{message}</p></div>
      {onRetry && <button className="btn-secondary btn-sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-softgold/50 text-charcoal"><Icon size={20} /></span>
      <div><p className="font-display font-bold text-ink">{title}</p>{message && <p className="mx-auto mt-1 max-w-sm text-sm text-stone">{message}</p>}</div>
      {action}
    </div>
  );
}
// Shared wrapper: shows loading / error / empty / content.
export function Async({ loading, error, onRetry, empty, emptyProps, children }) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) return <EmptyState {...emptyProps} />;
  return children;
}
