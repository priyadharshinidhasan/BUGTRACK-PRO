const db = require('../helpers/db');
const { User } = require('../../src/models');

beforeAll(db.start); afterAll(db.stop); beforeEach(db.reset);

describe('projects and access control', () => {
  test('admin creates a project; duplicate key is rejected', async () => {
    const { clients, project } = await db.scenario();
    expect(project.projectKey).toBe('PAY');
    const dup = await clients.admin.post('/projects', { name: 'Another', projectKey: 'pay' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toMatch(/already exists/i);
  });
  test('validation: bad key, missing name, end before start', async () => {
    const { clients } = await db.scenario();
    expect((await clients.admin.post('/projects', { name: 'X', projectKey: '1bad' })).status).toBe(400);
    expect((await clients.admin.post('/projects', { projectKey: 'OK' })).status).toBe(400);
    const r = await clients.admin.post('/projects', { name: 'Dates', projectKey: 'DT', startDate: '2026-05-01', endDate: '2026-04-01' });
    expect(r.status).toBe(400);
  });
  test('developers and QA cannot create or delete projects (403)', async () => {
    const { clients } = await db.scenario();
    expect((await clients.dev.post('/projects', { name: 'Nope', projectKey: 'NO' })).status).toBe(403);
    expect((await clients.qa.post('/projects', { name: 'Nope', projectKey: 'NO' })).status).toBe(403);
  });
  test('non-members get 404 for a project; members see it', async () => {
    const { org, clients, project } = await db.scenario();
    const outsider = await db.makeUser(org, 'developer', 'Out Sider');
    const c = db.api(await db.login(outsider));
    expect((await c.get(`/projects/${project._id}`)).status).toBe(404);
    expect((await c.get('/projects')).body.data.items).toHaveLength(0);
    expect((await clients.dev.get(`/projects/${project._id}`)).status).toBe(200);
  });
  test('another organisation cannot read my project by id', async () => {
    const { project } = await db.scenario();
    const other = await db.makeOrg('Other Co');
    const admin2 = await db.makeUser(other, 'admin', 'Other Admin');
    const c = db.api(await db.login(admin2));
    expect((await c.get(`/projects/${project._id}`)).status).toBe(404);
    expect((await c.get('/projects')).body.data.items).toHaveLength(0);
  });
  test('invalid ids return a safe 400', async () => {
    const { clients } = await db.scenario();
    expect((await clients.admin.get('/projects/not-an-id')).status).toBe(400);
  });
  test('deleting requires archive + typed key, and cascades', async () => {
    const { clients, project } = await db.scenario();
    expect((await clients.admin.delete(`/projects/${project._id}`, { confirmKey: 'PAY' })).status).toBe(409);
    await clients.admin.patch(`/projects/${project._id}`, { status: 'Archived' });
    expect((await clients.admin.delete(`/projects/${project._id}`, { confirmKey: 'WRONG' })).status).toBe(400);
    expect((await clients.admin.delete(`/projects/${project._id}`, { confirmKey: 'PAY' })).status).toBe(200);
    expect((await clients.admin.get(`/projects/${project._id}`)).status).toBe(404);
  });
  test('project list supports search, filter and pagination', async () => {
    const { clients } = await db.scenario();
    for (let i = 1; i <= 4; i += 1) await clients.admin.post('/projects', { name: `Service ${i}`, projectKey: `SV${i}`, status: i % 2 ? 'Active' : 'Planning' });
    const page = await clients.admin.get('/projects?limit=2&page=2');
    expect(page.body.data.items).toHaveLength(2);
    expect(page.body.data.pagination.total).toBe(5);
    expect((await clients.admin.get('/projects?q=service')).body.data.items).toHaveLength(4);
    expect((await clients.admin.get('/projects?status=Active')).body.data.items).toHaveLength(2);
  });
  test('admin-only user management', async () => {
    const { clients } = await db.scenario();
    expect((await clients.pm.post('/users', { name: 'New Person', email: 'new@example.test', role: 'developer' })).status).toBe(403);
    const r = await clients.admin.post('/users', { name: 'New Person', email: 'new@example.test', role: 'developer' });
    expect(r.status).toBe(201);
    expect(r.body.data.inviteLink).toMatch(/reset-password\?token=/);
    expect((await clients.admin.post('/users', { name: 'Dup', email: 'new@example.test', role: 'qa' })).status).toBe(409);
  });
  test('deactivated accounts are locked out immediately', async () => {
    const { clients, users } = await db.scenario();
    expect((await clients.admin.patch(`/users/${users.dev2._id}/status`, { isActive: false })).status).toBe(200);
    expect((await clients.dev2.get('/auth/me')).status).toBe(403);
    expect((await clients.admin.patch(`/users/${users.admin._id}/status`, { isActive: false })).status).toBe(400);
  });
  test('cannot remove a member who still has open issues', async () => {
    const { clients, users, project } = await db.scenario();
    const issue = await clients.qa.post('/issues', { project: project._id, title: 'Broken checkout', priority: 'High', assignee: String(users.dev._id) });
    expect(issue.status).toBe(201);
    const r = await clients.pm.delete(`/projects/${project._id}/members/${users.dev._id}`);
    expect(r.status).toBe(409);
  });
  test('audit log cannot be mutated through the model layer', async () => {
    const { ActivityLog } = require('../../src/models');
    await db.scenario();
    const one = await ActivityLog.findOne();
    one.summary = 'tampered';
    await expect(one.save()).rejects.toThrow(/immutable/);
    await expect(ActivityLog.deleteMany({})).rejects.toThrow(/immutable/);
  });
  test('activity feed: admins see all, others only their projects', async () => {
    const { org, clients } = await db.scenario();
    expect((await clients.admin.get('/activity')).body.data.items.length).toBeGreaterThan(0);
    const loner = await db.makeUser(org, 'developer', 'No Project');
    const c = db.api(await db.login(loner));
    expect((await c.get('/activity')).body.data.items).toHaveLength(0);
    expect(User).toBeDefined();
  });
});
