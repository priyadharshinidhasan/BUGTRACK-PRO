const db = require('../helpers/db');
const { Issue, Notification, Comment } = require('../../src/models');

beforeAll(db.start); afterAll(db.stop); beforeEach(db.reset);

const bug = (project, extra = {}) => ({ project: project._id, title: 'Checkout button does nothing', description: 'Clicking pay has no effect', priority: 'High', type: 'Bug', reproductionSteps: '1. Add item 2. Click Pay', expectedResult: 'Payment form opens', actualResult: 'Nothing happens', ...extra });

describe('issue creation', () => {
  test('QA reports a bug and gets a readable key; deadlines are set from SLA policy', async () => {
    const { clients, project } = await db.scenario();
    const res = await clients.qa.post('/issues', bug(project));
    expect(res.status).toBe(201);
    const issue = res.body.data.issue;
    expect(issue.issueKey).toBe('BT-001');
    expect(issue.status).toBe('Open');
    expect(new Date(issue.resolutionDeadline) - new Date(issue.createdAt)).toBe(24 * 3600 * 1000); // High = 24h
    expect(new Date(issue.responseDeadline) - new Date(issue.createdAt)).toBe(4 * 3600 * 1000);
  });
  test('concurrent creation never produces duplicate keys', async () => {
    const { clients, project } = await db.scenario();
    const results = await Promise.all(Array.from({ length: 15 }, (_, i) => clients.qa.post('/issues', bug(project, { title: `Parallel bug ${i}` }))));
    expect(results.every((r) => r.status === 201)).toBe(true);
    const keys = results.map((r) => r.body.data.issue.issueKey);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain('BT-015');
  });
  test('validation: priority, title, project, dates', async () => {
    const { clients, project } = await db.scenario();
    const bad = await clients.qa.post('/issues', bug(project, { priority: 'Urgent' }));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/Priority must be one of/);
    expect((await clients.qa.post('/issues', bug(project, { title: 'ab' }))).status).toBe(400);
    expect((await clients.qa.post('/issues', { title: 'No project here' })).status).toBe(400);
    expect((await clients.qa.post('/issues', bug(project, { dueDate: 'not-a-date' }))).status).toBe(400);
  });
  test('developers cannot create issues; outsiders cannot report in a project', async () => {
    const { org, clients, project } = await db.scenario();
    expect((await clients.dev.post('/issues', bug(project))).status).toBe(403);
    const outsider = db.api(await db.login(await db.makeUser(org, 'qa', 'Out QA')));
    expect((await outsider.post('/issues', bug(project))).status).toBe(404);
  });
  test('assignee must be a project member', async () => {
    const { org, clients, project } = await db.scenario();
    const stranger = await db.makeUser(org, 'developer', 'Stranger');
    const r = await clients.pm.post('/issues', bug(project, { assignee: String(stranger._id) }));
    expect(r.status).toBe(400);
  });
  test('notifications: assignment and critical issue reach the right people, not the actor', async () => {
    const { users, clients, project } = await db.scenario();
    await clients.qa.post('/issues', bug(project, { priority: 'Critical', assignee: String(users.dev._id) }));
    const devN = await Notification.find({ recipient: users.dev._id });
    expect(devN.map((n) => n.type)).toContain('assignment');
    const pmN = await Notification.find({ recipient: users.pm._id });
    expect(pmN.map((n) => n.type)).toContain('critical_issue');
    expect(await Notification.countDocuments({ recipient: users.qa._id })).toBe(0);
    const list = await clients.dev.get('/notifications');
    expect(list.body.data.unreadCount).toBeGreaterThan(0);
    await clients.dev.patch('/notifications/read-all');
    expect((await clients.dev.get('/notifications')).body.data.unreadCount).toBe(0);
  });
});

describe('assignment and status workflow', () => {
  async function seeded() {
    const s = await db.scenario();
    const r = await s.clients.qa.post('/issues', bug(s.project));
    return { ...s, id: r.body.data.issue._id };
  }
  test('only manager roles may assign', async () => {
    const { clients, users, id } = await seeded();
    expect((await clients.qa.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) })).status).toBe(403);
    expect((await clients.dev.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) })).status).toBe(403);
    const ok = await clients.pm.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) });
    expect(ok.status).toBe(200);
    expect(ok.body.data.issue.assignee.name).toBe('Dev Dani');
  });
  test('Workflow C: developer -> In Progress -> In Review; QA verifies', async () => {
    const { clients, users, id } = await seeded();
    await clients.pm.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) });
    expect((await clients.dev.patch(`/issues/${id}/status`, { status: 'In Progress' })).status).toBe(200);
    expect((await clients.dev.post(`/issues/${id}/comments`, { content: 'Reproduced, fixing now.' })).status).toBe(201);
    expect((await clients.dev.patch(`/issues/${id}/status`, { status: 'In Review' })).status).toBe(200);
    const denied = await clients.dev.patch(`/issues/${id}/status`, { status: 'Resolved' });
    expect(denied.status).toBe(400);
    const resolved = await clients.qa.patch(`/issues/${id}/status`, { status: 'Resolved' });
    expect(resolved.status).toBe(200);
    const issue = await Issue.findById(id);
    expect(issue.resolvedAt).toBeTruthy();
    expect(issue.firstResponseAt).toBeTruthy(); // developer activity counts as first response
    const hist = await clients.pm.get(`/issues/${id}/history`);
    const actions = hist.body.data.items.map((h) => h.action);
    expect(actions).toEqual(expect.arrayContaining(['issue.created', 'issue.assigned', 'issue.status_changed', 'comment.added']));
  });
  test('invalid transitions are rejected with a clear message', async () => {
    const { clients, id } = await seeded();
    const r = await clients.pm.patch(`/issues/${id}/status`, { status: 'Resolved' });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/not allowed/);
    expect((await clients.pm.patch(`/issues/${id}/status`, { status: 'Done' })).status).toBe(400);
  });
  test('developers can only move issues assigned to them', async () => {
    const { clients, users, id } = await seeded();
    await clients.pm.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) });
    const r = await clients.dev2.patch(`/issues/${id}/status`, { status: 'In Progress' });
    expect(r.status).toBe(403);
  });
  test('reopening requires an explanation, increments reopen count and clears resolvedAt', async () => {
    const { clients, users, id } = await seeded();
    await clients.pm.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) });
    await clients.dev.patch(`/issues/${id}/status`, { status: 'In Progress' });
    await clients.dev.patch(`/issues/${id}/status`, { status: 'In Review' });
    await clients.qa.patch(`/issues/${id}/status`, { status: 'Resolved' });
    expect((await clients.qa.patch(`/issues/${id}/status`, { status: 'Open' })).status).toBe(400);
    const ok = await clients.qa.patch(`/issues/${id}/status`, { status: 'Open', reason: 'Still fails on Safari 17' });
    expect(ok.status).toBe(200);
    const issue = await Issue.findById(id);
    expect(issue.reopenCount).toBe(1);
    expect(issue.resolvedAt).toBeUndefined();
    expect(await Comment.countDocuments({ issue: id, content: /Still fails on Safari/ })).toBe(1);
  });
  test('priority change recalculates SLA deadlines and is audited', async () => {
    const { clients, id } = await seeded();
    const r = await clients.pm.patch(`/issues/${id}`, { priority: 'Critical' });
    expect(r.status).toBe(200);
    const issue = await Issue.findById(id);
    expect(issue.resolutionDeadline - issue.createdAt).toBe(8 * 3600 * 1000);
    const hist = await clients.pm.get(`/issues/${id}/history`);
    expect(hist.body.data.items.some((h) => h.action === 'issue.priority_changed')).toBe(true);
  });
  test('developers cannot edit priority; QA can only edit their own reports', async () => {
    const { org, clients, users, id } = await seeded();
    await clients.pm.patch(`/issues/${id}/assign`, { assignee: String(users.dev._id) });
    expect((await clients.dev.patch(`/issues/${id}`, { priority: 'Low' })).status).toBe(403);
    expect((await clients.dev.patch(`/issues/${id}`, { actualEffort: 3 })).status).toBe(200);
    expect((await clients.qa.patch(`/issues/${id}`, { description: 'More detail added' })).status).toBe(200);
    const other = await db.makeUser(org, 'qa', 'Other QA');
    const proj = await clients.pm.get('/projects');
    await clients.pm.post(`/projects/${proj.body.data.items[0]._id}/members`, { userIds: [String(other._id)] });
    expect((await db.api(await db.login(other)).patch(`/issues/${id}`, { description: 'hijack' })).status).toBe(403);
  });
});

describe('comments', () => {
  test('empty comments rejected; authors edit/delete only their own; mentions notify', async () => {
    const { users, clients, project } = await db.scenario();
    const id = (await clients.qa.post('/issues', bug(project))).body.data.issue._id;
    expect((await clients.dev.post(`/issues/${id}/comments`, { content: '   ' })).status).toBe(400);
    const c = await clients.dev.post(`/issues/${id}/comments`, { content: 'Hey @Quin can you retest?', mentions: [String(users.qa._id)] });
    expect(c.status).toBe(201);
    const cid = c.body.data.comment._id;
    expect((await Notification.find({ recipient: users.qa._id })).map((n) => n.type)).toContain('mention');
    expect((await clients.qa.patch(`/comments/${cid}`, { content: 'edited by someone else' })).status).toBe(403);
    expect((await clients.dev.patch(`/comments/${cid}`, { content: 'Updated text' })).body.data.comment.editedAt).toBeTruthy();
    expect((await clients.qa.delete(`/comments/${cid}`)).status).toBe(403);
    expect((await clients.dev.delete(`/comments/${cid}`)).status).toBe(200);
  });
});

describe('listing, filtering, pagination, bulk', () => {
  test('filters, search, pagination and priority sort', async () => {
    const { users, clients, project } = await db.scenario();
    const mk = (t, p, extra) => clients.qa.post('/issues', bug(project, { title: t, priority: p, ...extra }));
    await mk('Login fails on mobile', 'Critical', { type: 'Security', assignee: String(users.dev._id) });
    await mk('Slow dashboard query', 'Low', { type: 'Performance' });
    await mk('Typo on settings page', 'Medium', { type: 'UI/UX' });
    await mk('Export crashes', 'High');
    const all = await clients.admin.get('/issues?limit=2&page=2');
    expect(all.body.data.items).toHaveLength(2);
    expect(all.body.data.pagination).toMatchObject({ total: 4, pages: 2 });
    expect((await clients.admin.get('/issues?priority=Critical,High')).body.data.items).toHaveLength(2);
    expect((await clients.admin.get('/issues?type=Performance')).body.data.items).toHaveLength(1);
    expect((await clients.admin.get(`/issues?assignee=${users.dev._id}`)).body.data.items).toHaveLength(1);
    expect((await clients.admin.get('/issues?assignee=unassigned')).body.data.items).toHaveLength(3);
    expect((await clients.admin.get('/issues?q=dashboard')).body.data.items[0].title).toMatch(/dashboard/i);
    const sorted = await clients.admin.get('/issues?sort=priority');
    expect(sorted.body.data.items.map((i) => i.priority)).toEqual(['Critical', 'High', 'Medium', 'Low']);
    expect((await clients.admin.get('/issues?sort=password')).status).toBe(400);
    expect((await clients.admin.get('/issues?q[$ne]=x')).status).toBe(400); // operator injection is rejected
  });
  test('users only see issues from projects they belong to', async () => {
    const { org, clients, project } = await db.scenario();
    await clients.qa.post('/issues', bug(project));
    const outsider = db.api(await db.login(await db.makeUser(org, 'developer', 'Nobody')));
    expect((await outsider.get('/issues')).body.data.items).toHaveLength(0);
    const id = (await clients.admin.get('/issues')).body.data.items[0]._id;
    expect((await outsider.get(`/issues/${id}`)).status).toBe(404);
  });
  test('bulk update reports partial failures', async () => {
    const { users, clients, project } = await db.scenario();
    const a = (await clients.qa.post('/issues', bug(project, { title: 'Bulk A issue' }))).body.data.issue._id;
    const b = (await clients.qa.post('/issues', bug(project, { title: 'Bulk B issue' }))).body.data.issue._id;
    const r = await clients.pm.post('/issues/bulk-update', { ids: [a, b], patch: { status: 'In Progress', assignee: String(users.dev._id) } });
    expect(r.body.data.updated).toHaveLength(2);
    const r2 = await clients.pm.post('/issues/bulk-update', { ids: [a, b], patch: { status: 'Resolved' } });
    expect(r2.body.data.failed).toHaveLength(2);
    expect((await clients.qa.post('/issues/bulk-update', { ids: [a], patch: { priority: 'Low' } })).status).toBe(403);
  });
  test('links, duplicates and priority suggestion', async () => {
    const { clients, project } = await db.scenario();
    const a = (await clients.qa.post('/issues', bug(project, { title: 'Payment page crashes on submit' }))).body.data.issue._id;
    const b = (await clients.qa.post('/issues', bug(project, { title: 'Receipt email missing' }))).body.data.issue._id;
    expect((await clients.pm.post(`/issues/${a}/links`, { issue: b, type: 'blocks' })).status).toBe(200);
    const detail = await clients.pm.get(`/issues/${b}`);
    expect(detail.body.data.issue.links[0].type).toBe('is_blocked_by');
    expect((await clients.pm.post(`/issues/${a}/links`, { issue: a, type: 'relates_to' })).status).toBe(400);
    const dup = await clients.qa.get(`/issues/duplicates?project=${project._id}&title=${encodeURIComponent('Payment page crash when submitting')}`);
    expect(dup.body.data.suggestions[0].issue.title).toMatch(/Payment page/);
    const sp = await clients.qa.post('/issues/suggest-priority', { severity: 'blocker', securityImpact: true, affectedUsers: 2000 });
    expect(sp.body.data.suggested).toBe('Critical');
  });
});
