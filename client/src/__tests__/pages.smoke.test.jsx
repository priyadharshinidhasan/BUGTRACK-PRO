/* Smoke test: renders every routed page against the REAL API and database (seeded demo data).
 * Skipped unless BT_SMOKE_API is set, e.g. BT_SMOKE_API=http://127.0.0.1:5055 npm test
 */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import api from '../services/api';
import { AuthProvider } from '../context/AuthContext';
import { NotificationProvider } from '../context/NotificationContext';
import { ToastProvider } from '../context/ToastContext';
import AppRoutes from '../routes/AppRoutes';

const BASE = process.env.BT_SMOKE_API;
const suite = BASE ? describe : describe.skip;

async function loginAs(email) {
  const r = await axios.post(`${BASE}/api/v1/auth/login`, { email, password: 'Demo@12345' }, { adapter: 'http' });
  const cookie = r.headers['set-cookie'].map((c) => c.split(';')[0]).join('; ');
  api.defaults.baseURL = `${BASE}/api/v1`; api.defaults.adapter = 'http';
  api.interceptors.request.clear();
  api.interceptors.request.use((c) => { c.headers.Cookie = cookie; return c; });
  return cookie;
}
const get = async (cookie, path) => (await axios.get(`${BASE}/api/v1${path}`, { headers: { Cookie: cookie }, adapter: 'http' })).data.data;

const mount = (path) => render(<MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><NotificationProvider><AppRoutes /></NotificationProvider></AuthProvider></ToastProvider></MemoryRouter>);

suite('every page renders with real data', () => {
  let errors; let ids = {};
  beforeAll(async () => {
    const cookie = await loginAs('admin@bugtrack.demo');
    ids = {
      project: (await get(cookie, '/projects')).items[0]._id, issue: (await get(cookie, '/issues?limit=1')).items[0]._id,
      sprint: (await get(cookie, '/sprints')).items[0]._id, release: (await get(cookie, '/releases')).items[0]._id, discussion: (await get(cookie, '/discussions')).items[0]._id,
    };
  });
  beforeEach(() => { errors = []; vi.spyOn(console, 'error').mockImplementation((...a) => errors.push(a.join(' '))); });
  afterEach(() => vi.restoreAllMocks());

  const pages = () => [
    ['/dashboard', 'Dashboard'], ['/workspace', 'My workspace'], ['/notifications', 'Notifications'], ['/projects', 'Projects'], [`/projects/${ids.project}`, 'Atlas Payments'],
    ['/issues', 'All issues'], [`/issues/${ids.issue}`, 'Description'], ['/kanban', 'Kanban board'], ['/sprints', 'Sprint management'], [`/sprints/${ids.sprint}`, 'Sprint backlog'],
    ['/releases', 'Release management'], [`/releases/${ids.release}`, 'Release readiness'], ['/team', 'Team members'], ['/discussions', 'Discussions'], [`/discussions/${ids.discussion}`, 'Retry strategy for failed webhooks'],
    ['/activity', 'Activity timeline'], ['/analytics', 'Analytics'], ['/reports', 'Reports'], ['/sla', 'SLA monitoring'], ['/admin/users', 'User management'], ['/settings', 'Settings'], ['/profile', 'My profile'],
  ];
  test.each([...Array(22).keys()])('page %i', async (i) => {
    const [path, text] = pages()[i];
    mount(path);
    await waitFor(() => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0), { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 400)); // let secondary requests settle
    expect(screen.queryByText("We couldn't load this")).toBeNull();
    const real = errors.filter((e) => !/not wrapped in act|width\(0\)|ResponsiveContainer/.test(e));
    expect(real).toEqual([]);
  });
});
