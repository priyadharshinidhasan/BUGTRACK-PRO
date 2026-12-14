import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import Avatar from '../../components/common/Avatar';
import { Field, Input } from '../../components/common/FormField';
import { Pill } from '../../components/common/Badges';
import { ROLE_LABELS } from '../../constants';
import { errMsg, fmtDate } from '../../utils/format';

const profileSchema = z.object({ name: z.string().trim().min(2, 'Enter your name'), avatar: z.string().trim().refine((v) => v === '' || /^https?:\/\//.test(v), 'Use a full http(s) image URL').optional() });
const pwSchema = z.object({ currentPassword: z.string().min(1, 'Enter your current password'), newPassword: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'), confirm: z.string() }).refine((d) => d.newPassword === d.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export function ProfileForms() {
  const { user, setUser } = useAuth(); const toast = useToast(); const [err, setErr] = useState(''); const [perr, setPerr] = useState('');
  const a = useForm({ resolver: zodResolver(profileSchema), defaultValues: { name: user.name, avatar: user.avatar || '' } });
  const b = useForm({ resolver: zodResolver(pwSchema) });
  const saveProfile = async (v) => { setErr(''); try { const d = await authService.updateProfile(v); setUser(d.user); toast.success('Profile updated'); } catch (e) { setErr(errMsg(e)); } };
  const savePw = async ({ currentPassword, newPassword }) => { setPerr(''); try { await authService.changePassword({ currentPassword, newPassword }); toast.success('Password changed'); b.reset(); } catch (e) { setPerr(errMsg(e)); } };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card card-pad">
        <div className="mb-5 flex items-center gap-4"><Avatar user={{ ...user, avatar: a.watch('avatar') }} size="lg" /><div><p className="font-display text-lg font-bold">{user.name}</p><p className="text-sm text-stone">{user.email}</p><p className="mt-1 flex items-center gap-2"><Pill>{ROLE_LABELS[user.role]}</Pill><Pill tone={user.isActive ? '#4F7F5E' : '#898B84'}>{user.isActive ? 'Active' : 'Inactive'}</Pill></p></div></div>
        <form onSubmit={a.handleSubmit(saveProfile)} className="space-y-4" noValidate>
          {err && <p className="text-sm text-danger" role="alert">{err}</p>}
          <Field label="Full name" htmlFor="pn" error={a.formState.errors.name && a.formState.errors.name.message}><Input id="pn" error={a.formState.errors.name} {...a.register('name')} /></Field>
          <Field label="Email" htmlFor="pe" hint="Email is managed by an administrator."><Input id="pe" value={user.email} disabled readOnly /></Field>
          <Field label="Avatar image URL" htmlFor="pa" hint="Optional. Leave empty to use your initials." error={a.formState.errors.avatar && a.formState.errors.avatar.message}><Input id="pa" placeholder="https://…" error={a.formState.errors.avatar} {...a.register('avatar')} /></Field>
          <button className="btn-primary" disabled={a.formState.isSubmitting}>{a.formState.isSubmitting ? 'Saving…' : 'Save profile'}</button>
          <p className="text-xs text-stone">Member since {fmtDate(user.createdAt)}{user.lastLoginAt ? ` · last sign-in ${fmtDate(user.lastLoginAt)}` : ''}</p>
        </form>
      </section>
      <section className="card card-pad">
        <h3 className="mb-4 text-base font-bold">Change password</h3>
        <form onSubmit={b.handleSubmit(savePw)} className="space-y-4" noValidate>
          {perr && <p className="text-sm text-danger" role="alert">{perr}</p>}
          <Field label="Current password" htmlFor="cp" error={b.formState.errors.currentPassword && b.formState.errors.currentPassword.message}><Input id="cp" type="password" autoComplete="current-password" error={b.formState.errors.currentPassword} {...b.register('currentPassword')} /></Field>
          <Field label="New password" htmlFor="np" hint="At least 8 characters with a letter and a number." error={b.formState.errors.newPassword && b.formState.errors.newPassword.message}><Input id="np" type="password" autoComplete="new-password" error={b.formState.errors.newPassword} {...b.register('newPassword')} /></Field>
          <Field label="Confirm new password" htmlFor="cn" error={b.formState.errors.confirm && b.formState.errors.confirm.message}><Input id="cn" type="password" autoComplete="new-password" error={b.formState.errors.confirm} {...b.register('confirm')} /></Field>
          <button className="btn-primary" disabled={b.formState.isSubmitting}>{b.formState.isSubmitting ? 'Updating…' : 'Update password'}</button>
          <p className="text-xs text-stone">Changing your password signs out every other session.</p>
        </form>
      </section>
    </div>
  );
}
export default function Profile() { return (<><PageHeader title="My profile" description="Your personal details and security." /><ProfileForms /></>); }
