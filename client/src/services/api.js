import axios from 'axios';

const api = axios.create({ baseURL: '/api/v1', withCredentials: true, headers: { 'Content-Type': 'application/json' }, timeout: 20000 });

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password'];
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const res = error.response;
    error.userMessage = res && res.data && res.data.message ? res.data.message : error.code === 'ECONNABORTED' ? 'The request timed out. Please try again.' : !res ? 'Cannot reach the server. Check your connection.' : 'Unexpected error';
    const url = (error.config && error.config.url) || '';
    // Session expiry: broadcast once so AuthContext can sign the user out and explain why.
    if (res && res.status === 401 && !AUTH_PATHS.some((p) => url.startsWith(p)) && url !== '/auth/me') window.dispatchEvent(new CustomEvent('bt:unauthorized', { detail: error.userMessage }));
    return Promise.reject(error);
  },
);

export const unwrap = (p) => p.then((r) => r.data.data);
export default api;
