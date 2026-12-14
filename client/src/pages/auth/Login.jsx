import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Field, Input } from '../../components/common/FormField';
import { errMsg } from '../../utils/format';
import AuthShell from './AuthShell';

export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
});

export default function Login() {
  const { user, login, sessionMessage } = useAuth();
  const nav = useNavigate(); const loc = useLocation();
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '', remember: false } });
  if (user) return <Navigate to={(loc.state && loc.state.from) || '/dashboard'} replace />;

  const onSubmit = async (values) => {
    setError('');
    try { await login(values); nav((loc.state && loc.state.from) || '/dashboard', { replace: true }); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <AuthShell title="Sign in" subtitle="Welcome back. Enter your details to continue." footer={<>Need an account? <Link to="/register" className="link">Create one</Link></>}>
      {sessionMessage && !error && <div className="mb-4 rounded border border-gold/50 bg-softgold/40 px-3 py-2.5 text-sm" role="status">{sessionMessage}</div>}
      {error && <div className="mb-4 rounded border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger" role="alert">{error}</div>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email && errors.email.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" error={errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password && errors.password.message}>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" error={errors.password} className="pr-10" {...register('password')} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-charcoal"><input type="checkbox" {...register('remember')} />Keep me signed in for 30 days</label>
          <Link to="/forgot-password" className="link">Forgot password?</Link>
        </div>
        <button className="btn-primary w-full py-2.5" disabled={isSubmitting}>{isSubmitting ? <><Loader2 size={16} className="animate-spin" />Signing in…</> : 'Sign in'}</button>
      </form>
    </AuthShell>
  );
}
