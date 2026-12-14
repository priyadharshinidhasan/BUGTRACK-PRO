export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
const fmt = (opts) => (d) => (d ? new Intl.DateTimeFormat('en-GB', opts).format(new Date(d)) : '—');
export const fmtDate = fmt({ day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDateTime = fmt({ day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export function timeAgo(d) {
  if (!d) return '';
  const s = Math.max(Math.floor((Date.now() - new Date(d).getTime()) / 1000), 0);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24); if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}
export function timeLeft(d) {
  if (!d) return '';
  const ms = new Date(d).getTime() - Date.now();
  const abs = Math.abs(ms); const h = Math.floor(abs / 36e5);
  const txt = h >= 48 ? `${Math.floor(h / 24)}d` : h >= 1 ? `${h}h` : `${Math.max(Math.floor(abs / 6e4), 1)}m`;
  return ms < 0 ? `${txt} overdue` : `${txt} left`;
}
export const classNames = (...c) => c.filter(Boolean).join(' ');
export const errMsg = (e, fallback = 'Something went wrong. Please try again.') => (e && (e.userMessage || (e.response && e.response.data && e.response.data.message) || e.message)) || fallback;
export function cleanParams(obj) {
  const out = {};
  Object.entries(obj || {}).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null && !(Array.isArray(v) && !v.length)) out[k] = Array.isArray(v) ? v.join(',') : v; });
  return out;
}
