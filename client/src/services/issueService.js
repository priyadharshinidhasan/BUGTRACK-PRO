import api, { unwrap } from './api';
export const issueService = {
  list: (params) => unwrap(api.get('/issues', { params })),
  get: (id) => unwrap(api.get(`/issues/${id}`)),
  create: (body) => unwrap(api.post('/issues', body)),
  update: (id, body) => unwrap(api.patch(`/issues/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/issues/${id}`)),
  setStatus: (id, status, reason) => unwrap(api.patch(`/issues/${id}/status`, { status, reason })),
  assign: (id, assignee) => unwrap(api.patch(`/issues/${id}/assign`, { assignee })),
  bulk: (ids, patch) => unwrap(api.post('/issues/bulk-update', { ids, patch })),
  history: (id) => unwrap(api.get(`/issues/${id}/history`)),
  watch: (id, on) => unwrap(on ? api.post(`/issues/${id}/watch`) : api.delete(`/issues/${id}/watch`)),
  link: (id, body) => unwrap(api.post(`/issues/${id}/links`, body)),
  unlink: (id, otherId) => unwrap(api.delete(`/issues/${id}/links/${otherId}`)),
  duplicates: (params) => unwrap(api.get('/issues/duplicates', { params })),
  suggestPriority: (body) => unwrap(api.post('/issues/suggest-priority', body)),
  addComment: (id, body) => unwrap(api.post(`/issues/${id}/comments`, body)),
  upload: (id, files) => { const fd = new FormData(); [...files].forEach((f) => fd.append('files', f)); return unwrap(api.post(`/issues/${id}/attachments`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })); },
  removeAttachment: (id, attId) => unwrap(api.delete(`/issues/${id}/attachments/${attId}`)),
  attachmentUrl: (id, attId, download) => `/api/v1/issues/${id}/attachments/${attId}${download ? '?download=1' : ''}`,
};
export const commentService = {
  update: (id, body) => unwrap(api.patch(`/comments/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/comments/${id}`)),
};
