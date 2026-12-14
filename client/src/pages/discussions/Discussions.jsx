import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, MessageSquare, Trash2, Pencil } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { discussionService } from '../../services/resources';
import { projectService } from '../../services/projectService';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import Avatar from '../../components/common/Avatar';
import FilterSelect from '../../components/common/Select2';
import { Field, Input, Select, Textarea } from '../../components/common/FormField';
import { Async } from '../../components/common/States';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { timeAgo, errMsg } from '../../utils/format';

function MentionBox({ members, value, onChange, mentions, setMentions, rows = 3, placeholder }) {
  const m = value.match(/@([\w .'-]{0,30})$/);
  const opts = m ? members.filter((x) => x.name.toLowerCase().startsWith(m[1].toLowerCase())).slice(0, 5) : [];
  return (
    <div className="relative"><Textarea rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {opts.length > 0 && <ul className="absolute z-10 mt-1 w-56 rounded border border-line bg-white shadow-pop">{opts.map((o) => <li key={o._id}><button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-ivory" onClick={() => { onChange(value.replace(/@([\w .'-]{0,30})$/, `@${o.name} `)); setMentions([...new Set([...mentions, o._id])]); }}><Avatar user={o} size="xs" />{o.name}</button></li>)}</ul>}
    </div>
  );
}

export default function Discussions() {
  const { id } = useParams(); const nav = useNavigate(); const { user } = useAuth(); const toast = useToast();
  const [project, setProject] = useState(''); const [showNew, setShowNew] = useState(false);
  const list = useFetch(() => discussionService.list({ ...(project ? { project } : {}), limit: 50 }), [project]);
  const projects = useFetch(() => projectService.list({ limit: 100 }), []);
  const open = useFetch(() => discussionService.get(id), [id], { enabled: Boolean(id) });
  const d = open.data && open.data.discussion;
  const [members, setMembers] = useState([]); const [reply, setReply] = useState(''); const [rm, setRm] = useState([]); const [editing, setEditing] = useState(false); const [draft, setDraft] = useState({ title: '', body: '' });
  const [nf, setNf] = useState({ project: '', title: '', body: '' }); const [nm, setNm] = useState([]); const [nerr, setNerr] = useState('');

  useEffect(() => { if (d) projectService.members(d.project._id).then((x) => setMembers([x.owner, ...x.members])).catch(() => {}); }, [d && d.project._id]); // eslint-disable-line
  useEffect(() => { if (showNew && nf.project) projectService.members(nf.project).then((x) => setMembers([x.owner, ...x.members])).catch(() => {}); }, [showNew, nf.project]);

  const post = async () => { if (!reply.trim()) return toast.error('Write a reply first.'); try { await discussionService.reply(id, { body: reply.trim(), mentions: rm }); setReply(''); setRm([]); open.reload(); list.reload(); } catch (e) { toast.error(errMsg(e)); } return null; };
  const create = async () => {
    if (!nf.project) return setNerr('Choose a project.'); if (nf.title.trim().length < 3) return setNerr('Title must be at least 3 characters.'); if (!nf.body.trim()) return setNerr('Write a message.');
    try { const r = await discussionService.create({ ...nf, mentions: nm }); setShowNew(false); setNf({ project: '', title: '', body: '' }); setNerr(''); list.reload(); nav(`/discussions/${r.discussion._id}`); } catch (e) { setNerr(errMsg(e)); } return null;
  };
  const saveEdit = async () => { try { await discussionService.update(id, draft); setEditing(false); open.reload(); list.reload(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async () => { if (!window.confirm('Delete this discussion and all replies?')) return; try { await discussionService.remove(id); toast.success('Discussion deleted'); nav('/discussions'); list.reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <>
      <PageHeader title="Discussions" description="Project conversations that do not belong on a single issue." actions={<><FilterSelect label="All projects" value={project} onChange={setProject} options={(projects.data ? projects.data.items : []).map((p) => ({ value: p._id, label: p.name }))} /><button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={16} />New discussion</button></>} />
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <div className="card overflow-hidden"><Async loading={list.loading} error={list.error} onRetry={list.reload} empty={list.data && !list.data.items.length} emptyProps={{ icon: MessageSquare, title: 'No discussions yet', message: 'Start one to share context with the project team.' }}>
          {list.data && <ul>{list.data.items.map((x) => (
            <li key={x._id}><button onClick={() => nav(`/discussions/${x._id}`)} className={`block w-full border-b border-line/70 px-4 py-3 text-left hover:bg-ivory ${x._id === id ? 'bg-softgold/30' : ''}`}>
              <p className="truncate text-sm font-semibold">{x.title}</p><p className="mt-0.5 text-xs text-stone">{x.project.name} · {x.author.name} · {x.replyCount} repl{x.replyCount === 1 ? 'y' : 'ies'} · {timeAgo(x.lastActivityAt)}</p></button></li>))}</ul>}
        </Async></div>
        <div className="card min-h-[300px]">
          {!id ? <p className="p-10 text-center text-sm text-stone">Select a discussion to read it.</p> : <Async loading={open.loading} error={open.error} onRetry={open.reload}>{d && (
            <div className="p-5">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-stone">{d.project.name}</p>{editing ? <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /> : <h2 className="text-xl font-extrabold">{d.title}</h2>}</div>
                {d.author._id === user.id && !editing && <div className="flex gap-2"><button className="btn-secondary btn-sm" onClick={() => { setDraft({ title: d.title, body: d.body }); setEditing(true); }}><Pencil size={13} />Edit</button><button className="btn-secondary btn-sm text-danger" onClick={remove}><Trash2 size={13} />Delete</button></div>}</div>
              <div className="mt-4 flex gap-3"><Avatar user={d.author} size="md" /><div className="min-w-0 flex-1"><p className="text-sm"><span className="font-semibold">{d.author.name}</span> <span className="text-xs text-stone">{timeAgo(d.createdAt)}{d.editedAt ? ' · edited' : ''}</span></p>
                {editing ? <div className="mt-2"><Textarea rows={5} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /><div className="mt-2 flex gap-2"><button className="btn-primary btn-sm" onClick={saveEdit}>Save</button><button className="btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button></div></div> : <p className="mt-1 whitespace-pre-wrap text-sm text-charcoal">{d.body}</p>}</div></div>
              <div className="mt-6 space-y-4 border-t border-line pt-4">{d.replies.map((r) => (
                <div key={r._id} className="flex gap-3"><Avatar user={r.author} size="sm" /><div className="flex-1"><p className="text-sm"><span className="font-semibold">{r.author.name}</span> <span className="text-xs text-stone">{timeAgo(r.createdAt)}</span></p><p className="whitespace-pre-wrap text-sm text-charcoal">{r.body}</p>
                  {r.author._id === user.id && <button className="mt-1 text-xs text-stone hover:text-danger" onClick={async () => { try { await discussionService.removeReply(id, r._id); open.reload(); } catch (e) { toast.error(errMsg(e)); } }}>Delete</button>}</div></div>))}
                {!d.replies.length && <p className="text-sm text-stone">No replies yet.</p>}</div>
              <div className="mt-5"><MentionBox members={members} value={reply} onChange={setReply} mentions={rm} setMentions={setRm} placeholder="Write a reply… use @ to mention a member" /><div className="mt-2 flex justify-end"><button className="btn-primary btn-sm" onClick={post}>Reply</button></div></div>
            </div>)}</Async>}
        </div>
      </div>
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Start a discussion" footer={<><button className="btn-secondary" onClick={() => setShowNew(false)}>Cancel</button><button className="btn-primary" onClick={create}>Post discussion</button></>}>
        <div className="space-y-4">{nerr && <p className="text-sm text-danger" role="alert">{nerr}</p>}
          <Field label="Project *"><Select value={nf.project} onChange={(e) => setNf({ ...nf, project: e.target.value })}><option value="">Select a project</option>{(projects.data ? projects.data.items : []).map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</Select></Field>
          <Field label="Title *"><Input value={nf.title} onChange={(e) => setNf({ ...nf, title: e.target.value })} /></Field>
          <Field label="Message *"><MentionBox members={members} value={nf.body} onChange={(v) => setNf({ ...nf, body: v })} mentions={nm} setMentions={setNm} rows={5} /></Field></div>
      </Modal>
    </>
  );
}
