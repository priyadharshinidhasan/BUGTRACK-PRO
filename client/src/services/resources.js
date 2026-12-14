import api, { unwrap } from './api';

const crud = (base) => ({
  list: (params) => unwrap(api.get(base, { params })),
  get: (id) => unwrap(api.get(`${base}/${id}`)),
  create: (body) => unwrap(api.post(base, body)),
  update: (id, body) => unwrap(api.patch(`${base}/${id}`, body)),
  remove: (id) => unwrap(api.delete(`${base}/${id}`)),
});

export const sprintService = { ...crud('/sprints'), start: (id) => unwrap(api.post(`/sprints/${id}/start`)), complete: (id, incomplete) => unwrap(api.post(`/sprints/${id}/complete`, { incomplete })), issues: (id, body) => unwrap(api.post(`/sprints/${id}/issues`, body)) };
export const releaseService = { ...crud('/releases'), issues: (id, body) => unwrap(api.post(`/releases/${id}/issues`, body)), notes: (id, save) => unwrap(api.post(`/releases/${id}/generate-notes`, { save })), complete: (id, force) => unwrap(api.post(`/releases/${id}/complete`, { force })) };
export const userService = { ...crud('/users'), setStatus: (id, isActive) => unwrap(api.patch(`/users/${id}/status`, { isActive })) };
export const notificationService = {
  list: (params) => unwrap(api.get('/notifications', { params })),
  read: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  readAll: () => unwrap(api.patch('/notifications/read-all')),
};
export const analyticsService = { overview: (p) => unwrap(api.get('/analytics/overview', { params: p })), issues: (p) => unwrap(api.get('/analytics/issues', { params: p })), workload: (p) => unwrap(api.get('/analytics/workload', { params: p })), sla: (p) => unwrap(api.get('/analytics/sla', { params: p })) };
export const reportService = { generate: (p) => unwrap(api.get('/reports', { params: p })), exportUrl: (p) => `/api/v1/reports/export?${new URLSearchParams(p).toString()}` };
export const slaService = { policies: () => unwrap(api.get('/sla/policies')), updatePolicy: (id, body) => unwrap(api.put(`/sla/policies/${id}`, body)), overview: (p) => unwrap(api.get('/sla/overview', { params: p })), scan: () => unwrap(api.post('/sla/scan')) };
export const activityService = { list: (p) => unwrap(api.get('/activity', { params: p })) };
export const discussionService = { ...crud('/discussions'), reply: (id, body) => unwrap(api.post(`/discussions/${id}/replies`, body)), removeReply: (id, rid) => unwrap(api.delete(`/discussions/${id}/replies/${rid}`)) };
export const settingsService = { get: () => unwrap(api.get('/settings')), updateOrg: (body) => unwrap(api.patch('/settings/organization', body)) };
export const searchService = { search: (q) => unwrap(api.get('/search', { params: { q } })), savedFilters: () => unwrap(api.get('/saved-filters')), saveFilter: (body) => unwrap(api.post('/saved-filters', body)), deleteFilter: (id) => unwrap(api.delete(`/saved-filters/${id}`)) };
