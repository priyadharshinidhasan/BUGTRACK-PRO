import { useState } from 'react';
import Modal from './Modal';

// Generic confirmation. `requireText` forces the user to type a value (used for destructive deletes).
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, requireText, onConfirm, onClose, children }) {
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const run = async () => { setBusy(true); try { await onConfirm(typed); onClose(); } finally { setBusy(false); setTyped(''); } };
  const blocked = requireText && typed !== requireText;
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={<>
      <button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
      <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={run} disabled={busy || blocked}>{busy ? 'Working…' : confirmLabel}</button>
    </>}>
      <p className="text-sm text-charcoal">{message}</p>
      {children}
      {requireText && (
        <div className="mt-4">
          <label className="label" htmlFor="confirm-text">Type <span className="font-semibold">{requireText}</span> to confirm</label>
          <input id="confirm-text" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
      )}
    </Modal>
  );
}
