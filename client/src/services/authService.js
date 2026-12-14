import api, { unwrap } from './api';
export const authService = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  logout: () => unwrap(api.post('/auth/logout')),
  me: () => unwrap(api.get('/auth/me')),
  updateProfile: (body) => unwrap(api.patch('/auth/me', body)),
  changePassword: (body) => unwrap(api.patch('/auth/change-password', body)),
  forgotPassword: (body) => api.post('/auth/forgot-password', body).then((r) => r.data.message),
  resetPassword: (body) => api.post('/auth/reset-password', body).then((r) => r.data.message),
};
