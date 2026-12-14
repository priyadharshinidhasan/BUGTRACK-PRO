import useFetch from '../../hooks/useFetch';
import { slaService } from '../../services/resources';
import { Async } from '../../components/common/States';
import { PriorityBadge } from '../../components/common/Badges';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../constants';
import { Link } from 'react-router-dom';

export default function SLAPolicies({ priorities }) {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => slaService.policies(), []);
  return (
    <div className="space-y-4"><p className="max-w-2xl text-sm text-stone">Priority levels are fixed by the platform: {priorities.join(', ')}. Each priority has an SLA policy that sets the response and resolution targets applied to new issues.</p>
      <div className="card"><Async loading={loading} error={error} onRetry={reload}>{data && <><ul className="divide-y divide-line/70">{data.items.map((p) => <li key={p._id} className="flex flex-wrap items-center gap-6 px-5 py-3 text-sm"><span className="w-24"><PriorityBadge priority={p.priority} /></span><span>Response <strong>{p.responseTarget} {p.responseUnit}</strong></span><span>Resolution <strong>{p.resolutionTarget} {p.resolutionUnit}</strong></span></li>)}</ul>
        <p className="border-t border-line px-5 py-3 text-xs text-stone">{data.note} {can(user, 'sla:manage') ? <>Edit targets on the <Link className="link" to="/sla">SLA Monitoring</Link> page; open issues are recalculated when you save.</> : 'Only administrators can change targets.'}</p></>}</Async></div></div>
  );
}
