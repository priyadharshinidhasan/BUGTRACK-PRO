import { forwardRef } from 'react';

export function Field({ label, error, hint, children, htmlFor, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-stone">{hint}</p>}
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
export const Input = forwardRef(({ error, className = '', ...p }, ref) => <input ref={ref} className={`input ${error ? 'input-error' : ''} ${className}`} aria-invalid={Boolean(error)} {...p} />);
export const Textarea = forwardRef(({ error, className = '', rows = 4, ...p }, ref) => <textarea ref={ref} rows={rows} className={`input ${error ? 'input-error' : ''} ${className}`} aria-invalid={Boolean(error)} {...p} />);
export const Select = forwardRef(({ error, className = '', children, ...p }, ref) => <select ref={ref} className={`input pr-8 ${error ? 'input-error' : ''} ${className}`} aria-invalid={Boolean(error)} {...p}>{children}</select>);
