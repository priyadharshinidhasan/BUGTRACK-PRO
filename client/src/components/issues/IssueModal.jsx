import { useState } from 'react';
import Modal from '../common/Modal';
import IssueForm from './IssueForm';
import { issueService } from '../../services/issueService';
import { useToast } from '../../context/ToastContext';

// Create or edit an issue inside a modal. onSaved(issue) is called after a successful save.
export default function IssueModal({ open, onClose, issue, defaultProject, onSaved }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const submit = async (body) => {
    setBusy(true);
    try {
      const d = issue ? await issueService.update(issue._id, body) : await issueService.create(body);
      toast.success(issue ? 'Issue updated' : `Issue ${d.issue.issueKey} created`);
      onSaved && onSaved(d.issue); onClose();
    } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title={issue ? `Edit ${issue.issueKey}` : 'Report an issue'}
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" type="submit" form="issue-form" disabled={busy}>{busy ? 'Saving…' : issue ? 'Save changes' : 'Create issue'}</button></>}>
      <IssueForm issue={issue} defaultProject={defaultProject} onSubmit={submit} />
    </Modal>
  );
}
