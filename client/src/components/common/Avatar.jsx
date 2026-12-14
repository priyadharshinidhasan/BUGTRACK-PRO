import { initials } from '../../utils/format';
const SIZES = { xs: 'h-6 w-6 text-[10px]', sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-14 w-14 text-base' };
export default function Avatar({ user, size = 'sm', title }) {
  const name = (user && user.name) || '';
  const cls = `${SIZES[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-softgold font-semibold text-obsidian ring-1 ring-gold/40 overflow-hidden`;
  if (user && user.avatar) return <img src={user.avatar} alt={name} title={title || name} className={`${cls} object-cover`} />;
  return <span className={cls} title={title || name} aria-label={name}>{initials(name)}</span>;
}
