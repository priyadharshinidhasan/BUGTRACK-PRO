import { EmptyState } from './States';
export default function ListCard({ title, count, children, empty = 'Nothing here right now.', action }) {
  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <h3 className="text-sm font-bold">{title}{count !== undefined && <span className="ml-2 rounded bg-ivory px-1.5 py-0.5 text-xs font-medium text-charcoal">{count}</span>}</h3>{action}
      </div>
      <div className="p-2">{count === 0 ? <EmptyState title={empty} /> : children}</div>
    </section>
  );
}
