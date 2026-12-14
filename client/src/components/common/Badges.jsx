import { ArrowUp, ArrowDown, Minus, Flame } from 'lucide-react';
import { STATUS_COLORS, PRIORITY_COLORS } from '../../constants';

// Text uses a darker shade for the light/gold tones so badges keep readable contrast on white.
const TEXT = { '#C5A46D': '#7A5C20', '#898B84': '#5F615B' };
const tint = (hex) => ({ color: TEXT[hex] || hex, backgroundColor: `${hex}1A`, borderColor: `${hex}55` });
export function StatusBadge({ status }) {
  return <span className="badge" style={tint(STATUS_COLORS[status] || '#898B84')}><span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[status] }} />{status}</span>;
}
const PIcon = { Critical: Flame, High: ArrowUp, Medium: Minus, Low: ArrowDown };
export function PriorityBadge({ priority }) {
  const Icon = PIcon[priority] || Minus;
  return <span className="badge" style={tint(PRIORITY_COLORS[priority] || '#898B84')}><Icon size={12} />{priority}</span>;
}
export function TypeBadge({ type }) { return <span className="badge border-line bg-ivory text-charcoal">{type}</span>; }
const PROJECT_TONE = { Planning: '#4F7791', Active: '#4F7F5E', 'On Hold': '#B87333', Completed: '#303632', Archived: '#898B84' };
export function ProjectStatusBadge({ status }) { return <span className="badge" style={tint(PROJECT_TONE[status] || '#898B84')}>{status}</span>; }
export function Pill({ children, tone = '#898B84' }) { return <span className="badge" style={tint(tone)}>{children}</span>; }
