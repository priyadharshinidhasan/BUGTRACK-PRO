import { classNames } from '../../utils/format';

// columns: [{ key, header, render?(row), className?, width? }]
export default function DataTable({ columns, rows, onRowClick, selectable, selected = [], onToggle, onToggleAll, rowKey = (r) => r._id || r.id }) {
  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(rowKey(r)));
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr>
            {selectable && <th className="th w-10"><input type="checkbox" aria-label="Select all" checked={allSelected} onChange={() => onToggleAll && onToggleAll(!allSelected)} /></th>}
            {columns.map((c) => <th key={c.key} className={classNames('th', c.className)} style={{ width: c.width }}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={classNames('bg-white', onRowClick && 'cursor-pointer hover:bg-ivory/70')}>
              {selectable && <td className="td" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Select row" checked={selected.includes(rowKey(r))} onChange={() => onToggle && onToggle(rowKey(r))} /></td>}
              {columns.map((c) => <td key={c.key} className={classNames('td', c.className)}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
