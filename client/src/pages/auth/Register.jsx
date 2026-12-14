import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Field, Input } from '../../components/common/FormField';
import { errMsg } from '../../utils/format';
import AuthShell from './AuthShell';

export const passwordRule = z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  organizationName: z.string().trim().optional(),
  password: passwordRule,
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export default function Register() {
  const { user, register: signUp } = useAuth();
  const nav = useNavigate(); const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/dashboard" replace />;
  const onSubmit = async ({ confirm, organizationName, ...rest }) => {
    setError('');
    try { await signUp({ ...rest, ...(organizationName ? { organizationName } : {}) }); nav('/dashboard', { replace: true }); } catch (e) { setError(errMsg(e)); }
  };
  return (
    <AuthShell title="Create your account" subtitle="The first account sets up the organisation and becomes its Admin. After that, registration is available only when an Admin enables it." footer={<>Already registered? <Link to="/login" className="link">Sign in</Link></>}>
      {error && <div className="mb-4 rounded border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger" role="alert">{error}</div>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="name" error={errors.name && errors.name.message}><Input id="name" autoComplete="name" error={errors.name} {...register('name')} /></Field>
        <Field label="Work email" htmlFor="email" error={errors.email && errors.email.message}><Input id="email" type="email" autoComplete="email" error={errors.email} {...register('email')} /></Field>
        <Field label="Organisation name" htmlFor="org" hint="Only used when you are the first user." error={errors.organizationName && errors.organizationName.message}><Input id="org" error={errors.organizationName} {...register('organizationName')} /></Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters with a letter and a number." error={errors.password && errors.password.message}><Input id="password" type="password" autoComplete="new-password" error={errors.password} {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm && errors.confirm.message}><Input id="confirm" type="password" autoComplete="new-password" error={errors.confirm} {...register('confirm')} /></Field>
        <button className="btn-primary w-full py-2.5" disabled={isSubmitting}>{isSubmitting ? <><Loader2 size={16} className="animate-spin" />Creating account…</> : 'Create account'}</button>
      </form>
    </AuthShell>
  );
}
