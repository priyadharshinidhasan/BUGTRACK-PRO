import Logo from '../../components/layout/Logo';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-obsidian p-12 text-ivory lg:flex">
        <Logo />
        <div className="max-w-md">
          <h2 className="font-display text-4xl font-extrabold leading-tight text-ivory">Engineering clarity.<br />Faster resolution.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-ivory/70">One workspace for projects, bug triage, sprints, releases and SLAs, built so every engineer can see what needs attention next.</p>
          <ul className="mt-8 space-y-3 text-sm text-ivory/80">
            {['Role-based access across Admin, Manager, Developer and QA', 'Issue lifecycle with enforced workflow rules', 'SLA tracking computed from recorded timestamps'].map((t) => (
              <li key={t} className="flex items-start gap-3"><span className="mt-2 h-px w-5 bg-gold" />{t}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-stone">BUGTRACK PRO · Engineering Intelligence &amp; Management Platform</p>
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-gold/15" />
        <div className="pointer-events-none absolute -bottom-32 -right-10 h-96 w-96 rounded-full border border-gold/10" />
      </aside>
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden"><Logo dark={false} /></div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-stone">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-stone">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
