import { useMemo, useRef, useState } from 'react';
import { Pencil, Trash2, CornerDownRight } from 'lucide-react';
import Avatar from '../common/Avatar';
import { Textarea } from '../common/FormField';
import { commentService, issueService } from '../../services/issueService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { timeAgo, errMsg } from '../../utils/format';

// Renders text and highlights @mentions that match known members.
function Rich({ text, names }) {
  if (!names.length) return <>{text}</>;
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))`, 'g');
  return <>{text.split(re).map((part, i) => (re.test(part) && part.startsWith('@') ? <span key={i} className="rounded bg-softgold/60 px-1 font-medium">{part}</span> : <span key={i}>{part}</span>))}</>;
}

function Composer({ members, onSubmit, placeholder = 'Add a comment… use @ to mention a teammate', autoFocus, onCancel, initial = '', submitLabel = 'Comment' }) {
  const [text, setText] = useState(initial); const [mentions, setMentions] = useState([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const ref = useRef(null);
  const match = text.match(/@([\w .'-]{0,30})$/);
  const options = match ? members.filter((m) => m.name.toLowerCase().startsWith(match[1].toLowerCase())).slice(0, 5) : [];
  const pick = (m) => { setText(text.replace(/@([\w .'-]{0,30})$/, `@${m.name} `)); setMentions((s) => [...new Set([...s, m._id])]); ref.current && ref.current.focus(); };
  const send = async () => {
    if (!text.trim()) { setErr('Write something before posting.'); return; }
    setBusy(true); setErr('');
    try { await onSubmit({ content: text.trim(), mentions: mentions.filter((id) => members.some((m) => m._id === id && text.includes(`@${m.name}`))) }); setText(''); setMentions([]); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="relative">
      <Textarea ref={ref} rows={3} value={text} onChange={(e) => { setText(e.target.value); setErr(''); }} placeholder={placeholder} autoFocus={autoFocus} error={err} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send(); }} />
      {options.length > 0 && <ul className="absolute z-10 mt-1 w-56 overflow-hidden rounded border border-line bg-white shadow-pop">{options.map((m) => <li key={m._id}><button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-ivory" onClick={() => pick(m)}><Avatar user={m} size="xs" />{m.name}</button></li>)}</ul>}
      {err && <p className="mt-1 text-xs text-danger" role="alert">{err}</p>}
      <div className="mt-2 flex justify-end gap-2">{onCancel && <button className="btn-ghost btn-sm" onClick={onCancel}>Cancel</button>}<button className="btn-primary btn-sm" onClick={send} disabled={busy}>{busy ? 'Posting…' : submitLabel}</button></div>
    </div>
  );
}

export default function CommentSection({ issueId, comments, members, onChange }) {
  const { user } = useAuth(); const toast = useToast();
  const [replyTo, setReplyTo] = useState(null); const [editing, setEditing] = useState(null);
  const names = useMemo(() => members.map((m) => m.name), [members]);
  const roots = comments.filter((c) => !c.parentComment);
  const replies = (id) => comments.filter((c) => String(c.parentComment) === String(id));

  const add = (parentComment) => async (body) => { await issueService.addComment(issueId, { ...body, parentComment: parentComment || null }); setReplyTo(null); onChange(); toast.success('Comment posted'); };
  const save = (c) => async (body) => { await commentService.update(c._id, body); setEditing(null); onChange(); };
  const del = async (c) => { if (!window.confirm('Delete this comment? Replies to it will be removed too.')) return; try { await commentService.remove(c._id); onChange(); toast.success('Comment deleted'); } catch (e) { toast.error(errMsg(e)); } };

  const Item = ({ c, nested }) => (
    <div className={`flex gap-3 ${nested ? 'ml-10 mt-3' : ''}`}>
      <Avatar user={c.author} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2"><span className="text-sm font-semibold">{c.author.name}</span><span className="text-xs text-stone">{timeAgo(c.createdAt)}{c.editedAt ? ' · edited' : ''}</span></div>
        {editing === c._id ? <Composer members={members} initial={c.content} submitLabel="Save" onSubmit={save(c)} onCancel={() => setEditing(null)} autoFocus /> : <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-charcoal"><Rich text={c.content} names={names} /></p>}
        {editing !== c._id && (
          <div className="mt-1 flex gap-3 text-xs text-stone">
            {!nested && <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setReplyTo(replyTo === c._id ? null : c._id)}><CornerDownRight size={12} />Reply</button>}
            {c.author._id === user.id && <><button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setEditing(c._id)}><Pencil size={12} />Edit</button><button className="inline-flex items-center gap-1 hover:text-danger" onClick={() => del(c)}><Trash2 size={12} />Delete</button></>}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div>
      <div className="space-y-5">
        {!roots.length && <p className="text-sm text-stone">No comments yet. Start the conversation below.</p>}
        {roots.map((c) => (
          <div key={c._id}>
            <Item c={c} />
            {replies(c._id).map((r) => <Item key={r._id} c={r} nested />)}
            {replyTo === c._id && <div className="ml-10 mt-3"><Composer members={members} placeholder="Write a reply…" submitLabel="Reply" autoFocus onCancel={() => setReplyTo(null)} onSubmit={add(c._id)} /></div>}
          </div>
        ))}
      </div>
      <div className="mt-6 border-t border-line pt-4"><Composer members={members} onSubmit={add(null)} /></div>
    </div>
  );
}
