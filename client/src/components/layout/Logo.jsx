export default function Logo({ compact = false, dark = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill={dark ? '#303632' : '#202321'} /><path d="M9 8h8a4 4 0 0 1 1.6 7.7A4.2 4.2 0 0 1 17.5 24H9z M13 11.5v3h3.6a1.5 1.5 0 0 0 0-3zm0 6.2v3.2h4a1.6 1.6 0 0 0 0-3.2z" fill="#C5A46D" fillRule="evenodd" /></svg>
      {!compact && (
        <div className="leading-none">
          <span className={`font-display text-[15px] font-extrabold tracking-tight ${dark ? 'text-ivory' : 'text-ink'}`}>BUGTRACK</span>
          <span className="ml-1.5 rounded-sm border border-gold/70 px-1 py-px font-display text-[10px] font-bold text-gold">PRO</span>
        </div>
      )}
    </div>
  );
}
