import api, { unwrap } from './api';
export const projectService = {
  list: (params) => unwrap(api.get('/projects', { params })),
  get: (id) => unwrap(api.get(`/projects/${id}`)),
  create: (body) => unwrap(api.post('/projects', body)),
  update: (id, body) => unwrap(api.patch(`/projects/${id}`, body)),
  remove: (id, confirmKey) => unwrap(api.delete(`/projects/${id}`, { data: { confirmKey } })),
  members: (id) => unwrap(api.get(`/projects/${id}/members`)),
  addMembers: (id, userIds) => unwrap(api.post(`/projects/${id}/members`, { userIds })),
  removeMember: (id, userId) => unwrap(api.delete(`/projects/${id}/members/${userId}`)),
};
