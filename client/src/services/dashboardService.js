import api, { unwrap } from './api';
export const dashboardService = {
  overview: (params) => unwrap(api.get('/dashboard/overview', { params })),
  trends: (params) => unwrap(api.get('/dashboard/trends', { params })),
  workload: (params) => unwrap(api.get('/dashboard/workload', { params })),
};
