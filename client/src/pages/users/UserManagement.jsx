import { useState } from 'react';
import { Plus, Copy, Check } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import useDebounce from '../../hooks/useDebounce';
import { userService } from '../../services/resources';
import PageHeader from '../../components/common/PageHeader';
import SearchBar from '../../components/common/SearchBar';
import FilterSelect from '../../components/common/Select2';
import DataTable from '../../components/tables/DataTable';
import Avatar from '../../components/common/Avatar';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Field, Input, Select } from '../../components/common/FormField';
import { Pill } from '../../components/common/Badges';
import { Async } from '../../components/common/States';
import { ROLE_LABELS } from '../../constants';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { errMsg } from '../../utils/format';

export default function UserManagement() {
  const { user: me } = useAuth(); const toast = useToast();
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [active, setActive] = useState('');
  const [form, setForm] = useState(null); const [invite, setInvite] = useState(null); const [toggle, setToggle] = useState(null); const [copied, setCopied] = useState(false);
  const dq = useDebounce(q, 300);
  const { data, loading, error, reload } = useFetch(() => userService.list({ q: dq || undefined, role: role || undefined, isActive: active || undefined, limit: 100 }), [dq, role, active]);

  const save = async () => {
    const f = form; const err = {};
    if (!f.name || f.name.trim().length < 2) err.name = 'Enter a name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email || '')) err.email = 'Enter a valid email address';
    if (f.password && (f.password.length < 8 || !/\d/.test(f.password) || !/[A-Za-z]/.test(f.password))) err.password = 'At least 8 characters with a letter and a number';
    if (Object.keys(err).length) { setForm({ ...f, err }); return; }
    try {
      if (f.id) { await userService.update(f.id, { name: f.name, email: f.email, role: f.role }); toast.success('Member updated'); setForm(null); }
      else { const d = await userService.create({ name: f.name, email: f.email, role: f.role, ...(f.password ? { password: f.password } : {}) }); setForm(null); if (d.inviteLink) setInvite({ name: f.name, link: d.inviteLink }); else toast.success('Account created'); }
      reload();
    } catch (e) { setForm({ ...f, err: { form: errMsg(e) } }); }
  };
  const columns = [
    { key: 'name', header: 'Member', render: (u) => <span className="flex items-center gap-3"><Avatar user={u} size="md" /><span><span className="block font-medium">{u.name}</span><span className="text-xs text-stone">{u.email}</span></span></span> },
    { key: 'role', header: 'Role', render: (u) => ROLE_LABELS[u.role] },
    { key: 'status', header: 'Status', render: (u) => <Pill tone={u.isActive ? '#4F7F5E' : '#898B84'}>{u.isActive ? 'Active' : 'Deactivated'}</Pill> },
    { key: 'open', header: 'Open issues', render: (u) => u.openIssues },
    { key: 'actions', header: '', render: (u) => (
      <div className="flex justify-end gap-2"><button className="btn-secondary btn-sm" onClick={() => setForm({ id: u.id, name: u.name, email: u.email, role: u.role, err: {} })}>Edit</button>
        {u.id !== me.id && <button className={`btn-secondary btn-sm ${u.isActive ? 'text-danger' : ''}`} onClick={() => setToggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button>}</div>) },
  ];
  return (
    <>
      <PageHeader title="User management" description="Create accounts, assign roles and control who can sign in." actions={<button className="btn-primary" onClick={() => setForm({ name: '', email: '', role: 'developer', password: '', err: {} })}><Plus size={16} />Add member</button>} />
      <div className="mb-4 flex flex-wrap gap-2"><SearchBar className="w-full sm:w-64" value={q} onChange={setQ} placeholder="Search members" /><FilterSelect label="Any role" value={role} onChange={setRole} options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))} /><FilterSelect label="Any status" value={active} onChange={setActive} options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Deactivated' }]} /></div>
      <div className="card overflow-hidden"><Async loading={loading} error={error} onRetry={reload} empty={data && !data.items.length} emptyProps={{ title: 'No members found' }}>{data && <DataTable columns={columns} rows={data.items} rowKey={(u) => u.id} />}</Async></div>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} size="sm" title={form && form.id ? 'Edit member' : 'Add member'} footer={<><button className="btn-secondary" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" onClick={save}>{form && form.id ? 'Save changes' : 'Create'}</button></>}>
        {form && <div className="space-y-4">{form.err.form && <p className="text-sm text-danger" role="alert">{form.err.form}</p>}
          <Field label="Full name" error={form.err.name}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={form.err.name} /></Field>
          <Field label="Email" error={form.err.email}><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={form.err.email} /></Field>
          <Field label="Role" hint={form.id && form.id === me.id ? 'You cannot change your own role.' : undefined}><Select value={form.role} disabled={form.id === me.id} onChange={(e) => setForm({ ...form, role: e.target.value })}>{Object.entries(ROLE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          {!form.id && <Field label="Initial password" hint="Leave blank to generate a one-time invitation link instead." error={form.err.password}><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={form.err.password} autoComplete="new-password" /></Field>}</div>}
      </Modal>
      <Modal open={Boolean(invite)} onClose={() => setInvite(null)} title="Invitation link" size="sm" footer={<button className="btn-primary" onClick={() => setInvite(null)}>Done</button>}>
        {invite && <div className="space-y-3 text-sm"><p>Share this one-time link with <strong>{invite.name}</strong>. They will choose their own password. It is valid for 7 days and is shown only once.</p>
          <div className="flex gap-2"><input readOnly className="input font-mono text-xs" value={invite.link} onFocus={(e) => e.target.select()} aria-label="Invitation link" /><button className="btn-secondary" onClick={() => { navigator.clipboard.writeText(invite.link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={16} /> : <Copy size={16} />}</button></div></div>}
      </Modal>
      <ConfirmDialog open={Boolean(toggle)} onClose={() => setToggle(null)} danger={toggle && toggle.isActive} title={toggle && toggle.isActive ? 'Deactivate account?' : 'Activate account?'} confirmLabel={toggle && toggle.isActive ? 'Deactivate' : 'Activate'}
        message={toggle && toggle.isActive ? `${toggle.name} will be signed out and unable to sign in. Their issues and history are kept.` : `${toggle && toggle.name} will be able to sign in again.`}
        onConfirm={async () => { try { await userService.setStatus(toggle.id, !toggle.isActive); toast.success('Account updated'); reload(); } catch (e) { toast.error(errMsg(e)); throw e; } }} />
    </>
  );
}
