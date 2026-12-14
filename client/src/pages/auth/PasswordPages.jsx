import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, MailCheck } from 'lucide-react';
import { authService } from '../../services/authService';
import { Field, Input } from '../../components/common/FormField';
import { errMsg } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import AuthShell from './AuthShell';
import { passwordRule } from './Register';

export function ForgotPassword() {
  const [done, setDone] = useState(''); const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(z.object({ email: z.string().min(1, 'Email is required').email('Enter a valid email address') })) });
  const onSubmit = async (v) => { setError(''); try { setDone(await authService.forgotPassword(v)); } catch (e) { setError(errMsg(e)); } };
  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we will send a reset link if an account exists." footer={<Link to="/login" className="link">Back to sign in</Link>}>
      {done ? (
        <div className="flex gap-3 rounded border border-line bg-white p-4 text-sm"><MailCheck className="mt-0.5 shrink-0 text-gold" size={20} /><p>{done} The link is valid for 30 minutes. If email delivery is not configured for this deployment, ask an administrator for a new invite link.</p></div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <div className="rounded border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger" role="alert">{error}</div>}
          <Field label="Email" htmlFor="email" error={errors.email && errors.email.message}><Input id="email" type="email" error={errors.email} {...register('email')} /></Field>
          <button className="btn-primary w-full py-2.5" disabled={isSubmitting}>{isSubmitting ? <><Loader2 size={16} className="animate-spin" />Sending…</> : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams(); const token = params.get('token') || '';
  const nav = useNavigate(); const toast = useToast(); const [error, setError] = useState('');
  const schema = z.object({ password: passwordRule, confirm: z.string() }).refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  const onSubmit = async ({ password }) => { setError(''); try { await authService.resetPassword({ token, password }); toast.success('Password updated. Please sign in.'); nav('/login'); } catch (e) { setError(errMsg(e)); } };
  return (
    <AuthShell title="Choose a new password" subtitle="This also works for first-time setup from an invitation link." footer={<Link to="/login" className="link">Back to sign in</Link>}>
      {!token && <div className="mb-4 rounded border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger">This link is missing its token. Open the full link from your email or invitation.</div>}
      {error && <div className="mb-4 rounded border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger" role="alert">{error}</div>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="New password" htmlFor="password" hint="At least 8 characters with a letter and a number." error={errors.password && errors.password.message}><Input id="password" type="password" autoComplete="new-password" error={errors.password} {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm && errors.confirm.message}><Input id="confirm" type="password" autoComplete="new-password" error={errors.confirm} {...register('confirm')} /></Field>
        <button className="btn-primary w-full py-2.5" disabled={isSubmitting || !token}>{isSubmitting ? 'Saving…' : 'Update password'}</button>
      </form>
    </AuthShell>
  );
}
