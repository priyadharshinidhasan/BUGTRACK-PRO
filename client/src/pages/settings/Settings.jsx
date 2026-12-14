import { useEffect, useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { settingsService } from '../../services/resources';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import Tabs from '../../components/common/Tabs';
import { Field, Input, Select, Textarea } from '../../components/common/FormField';
import { Async } from '../../components/common/States';
import { PriorityBadge, Pill } from '../../components/common/Badges';
import { ProfileForms } from '../profile/Profile';
import { SlaPolicyEditor } from '../sla/SLAMonitoring';
import { ROLE_LABELS, STATUSES, ISSUE_TYPES } from '../../constants';
import { errMsg } from '../../utils/format';

const NOTIF = [['assignment', 'Assignments and reassignments'], ['status_change', 'Status changes'], ['priority_change', 'Priority changes'], ['comment', 'New comments and discussion replies'], ['mention', '@mentions'], ['deadline', 'Upcoming and overdue deadlines'], ['sla', 'SLA breaches'], ['sprint_release', 'Sprint and release updates']];

export default function Settings() {
  const { user, setUser } = useAuth(); const toast = useToast(); const admin = user.role === 'admin';
  const [tab, setTab] = useState('profile');
  const { data, loading, error, reload } = useFetch(() => settingsService.get(), []);
  const [org, setOrg] = useState(null);
  useEffect(() => { if (data) { const o = data.organization; setOrg({ name: o.name, description: o.description || '', issuePrefix: o.issuePrefix, settings: { ...o.settings, categories: (o.settings.categories || []).join(', ') } }); } }, [data]);
  const saveOrg = async () => {
    try { await settingsService.updateOrg({ name: org.name, description: org.description, issuePrefix: org.issuePrefix, settings: { publicRegistration: org.settings.publicRegistration, defaultProjectStatus: org.settings.defaultProjectStatus, defaultIssueType: org.settings.defaultIssueType, categories: org.settings.categories.split(',').map((c) => c.trim()).filter(Boolean), timezone: org.settings.timezone } }); toast.success('Settings saved'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const togglePref = async (k) => { const cur = user.notificationPrefs[k] !== false; try { const d = await authService.updateProfile({ notificationPrefs: { [k]: !cur } }); setUser(d.user); } catch (e) { toast.error(errMsg(e)); } };
  const tabs = [{ value: 'profile', label: 'Profile' }, { value: 'notifications', label: 'Notifications' }, { value: 'organization', label: 'Organization' }, { value: 'projects', label: 'Projects' }, { value: 'workflow', label: 'Workflow' }, { value: 'priorities', label: 'Priorities' }, { value: 'sla', label: 'SLA' }, { value: 'access', label: 'Access' }];
  const OrgSection = ({ children }) => (!org ? null : <div className="card card-pad max-w-2xl space-y-4">{children}{admin ? <button className="btn-primary" onClick={saveOrg}>Save settings</button> : <p className="text-xs text-stone">Only administrators can change organization settings.</p>}</div>);

  return (
    <>
      <PageHeader title="Settings" description="Personal preferences and, for administrators, organization-wide configuration." />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'profile' && <ProfileForms />}
      {tab === 'notifications' && (
        <div className="card card-pad max-w-xl"><h3 className="mb-1 text-base font-bold">In-app notifications</h3><p className="mb-4 text-sm text-stone">Choose which events create a notification for you. Changes apply immediately.</p>
          <ul className="divide-y divide-line/70">{NOTIF.map(([k, l]) => <li key={k} className="flex items-center justify-between py-3 text-sm"><span>{l}</span><input type="checkbox" className="h-4 w-4" checked={user.notificationPrefs[k] !== false} onChange={() => togglePref(k)} aria-label={l} /></li>)}</ul></div>
      )}
      {['organization', 'projects', 'workflow', 'priorities', 'sla', 'access'].includes(tab) && (
        <Async loading={loading} error={error} onRetry={reload}>{data && <>
          {tab === 'organization' && <OrgSection>
            <Field label="Organization name"><Input disabled={!admin} value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} /></Field>
            <Field label="Description"><Textarea rows={3} disabled={!admin} value={org.description} onChange={(e) => setOrg({ ...org, description: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Issue key prefix" hint="Used for new issues, e.g. BT-001. Existing keys do not change."><Input disabled={!admin} value={org.issuePrefix} onChange={(e) => setOrg({ ...org, issuePrefix: e.target.value.toUpperCase() })} maxLength={5} /></Field>
              <Field label="Reference timezone" hint="Display preference only. Deadlines are stored in UTC."><Input disabled={!admin} value={org.settings.timezone} onChange={(e) => setOrg({ ...org, settings: { ...org.settings, timezone: e.target.value } })} /></Field></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!admin} checked={org.settings.publicRegistration} onChange={(e) => setOrg({ ...org, settings: { ...org.settings, publicRegistration: e.target.checked } })} />Allow public registration (new accounts get the QA / Reporter role)</label></OrgSection>}
          {tab === 'projects' && <OrgSection>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Default project status"><Select disabled={!admin} value={org.settings.defaultProjectStatus} onChange={(e) => setOrg({ ...org, settings: { ...org.settings, defaultProjectStatus: e.target.value } })}><option>Planning</option><option>Active</option></Select></Field>
              <Field label="Default issue type"><Select disabled={!admin} value={org.settings.defaultIssueType} onChange={(e) => setOrg({ ...org, settings: { ...org.settings, defaultIssueType: e.target.value } })}>{ISSUE_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field></div>
            <Field label="Issue categories" hint="Comma separated"><Input disabled={!admin} value={org.settings.categories} onChange={(e) => setOrg({ ...org, settings: { ...org.settings, categories: e.target.value } })} /></Field></OrgSection>}
          {tab === 'workflow' && <div className="card card-pad"><p className="mb-4 text-sm text-stone">{data.workflow.note} Developers and QA can use only the transitions marked for their role; moving an issue back or reopening it requires an explanation.</p>
            <div className="scroll-thin overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr><th className="th">From</th><th className="th">Allowed next statuses</th><th className="th">Developer</th><th className="th">QA</th></tr></thead><tbody>
              {STATUSES.map((s) => <tr key={s}><td className="td font-medium">{s}</td><td className="td">{data.workflow.transitions[s].join(', ')}</td>
                <td className="td text-xs">{data.workflow.transitions[s].filter((t) => data.workflow.roleTransitions.developer.includes(`${s}>${t}`)).join(', ') || '—'}</td><td className="td text-xs">{data.workflow.transitions[s].filter((t) => data.workflow.roleTransitions.qa.includes(`${s}>${t}`)).join(', ') || '—'}</td></tr>)}</tbody></table></div></div>}
          {tab === 'priorities' && <div className="card card-pad max-w-xl"><p className="mb-4 text-sm text-stone">Priority levels are fixed. Their response and resolution targets are configured in the SLA tab.</p><ul className="divide-y divide-line/70">{data.priorities.map((p, i) => <li key={p} className="flex items-center justify-between py-3 text-sm"><PriorityBadge priority={p} /><span className="text-stone">Rank {i + 1}</span></li>)}</ul></div>}
          {tab === 'sla' && <div className="card card-pad">{admin ? <SlaPolicyEditor /> : <p className="text-sm text-stone">Only administrators can change SLA targets. Current targets are visible on the SLA Monitoring page.</p>}</div>}
          {tab === 'access' && <div className="card card-pad"><p className="mb-4 text-sm text-stone">{data.access.note} {admin ? 'Change a person&apos;s role in User Management.' : ''}</p>
            <div className="scroll-thin overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr><th className="th">Permission</th>{Object.values(ROLE_LABELS).map((l) => <th key={l} className="th text-center">{l}</th>)}</tr></thead><tbody>
              {Object.entries(data.access.permissions).map(([perm, roles]) => <tr key={perm}><td className="td font-medium">{perm.replace(':', ' → ')}</td>{Object.keys(ROLE_LABELS).map((r) => <td key={r} className="td text-center">{roles.includes(r) ? <Pill tone="#4F7F5E">Yes</Pill> : <span className="text-stone">—</span>}</td>)}</tr>)}</tbody></table></div></div>}
        </>}</Async>
      )}
    </>
  );
}
