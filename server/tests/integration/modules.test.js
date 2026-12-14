const db = require('../helpers/db');
const { Issue } = require('../../src/models');

beforeAll(db.start); afterAll(db.stop); beforeEach(db.reset);

async function withIssues() {
  const s = await db.scenario();
  const mk = async (title, priority, assignee) => (await s.clients.qa.post('/issues', { project: s.project._id, title, priority, type: 'Bug', ...(assignee ? { assignee: String(assignee) } : {}) })).body.data.issue._id;
  const ids = [await mk('Alpha defect', 'Critical', s.users.dev._id), await mk('Beta defect', 'High', s.users.dev2._id), await mk('Gamma defect', 'Low', s.users.dev._id)];
  return { ...s, ids };
}

describe('Workflow D - sprint execution', () => {
  test('create, fill, start, progress, complete', async () => {
    const { clients, project, ids, users } = await withIssues();
    const start = new Date(); const end = new Date(Date.now() + 14 * 864e5);
    expect((await clients.dev.post('/sprints', { name: 'S1', project: project._id, startDate: start, endDate: end })).status).toBe(403);
    expect((await clients.pm.post('/sprints', { name: 'Bad', project: project._id, startDate: end, endDate: start })).status).toBe(400);
    const sp = (await clients.pm.post('/sprints', { name: 'Sprint 1', goal: 'Stabilise checkout', project: project._id, startDate: start, endDate: end, members: [String(users.dev._id)] })).body.data.sprint;
    expect((await clients.pm.post(`/sprints/${sp._id}/start`)).status).toBe(400); // empty sprint
    await clients.pm.post(`/sprints/${sp._id}/issues`, { add: ids });
    expect((await clients.pm.post(`/sprints/${sp._id}/start`)).status).toBe(200);
    expect((await clients.pm.post('/sprints', { name: 'Sprint 2', project: project._id, startDate: start, endDate: end })).status).toBe(201);
    await clients.dev.patch(`/issues/${ids[0]}/status`, { status: 'In Progress' });
    await clients.dev.patch(`/issues/${ids[0]}/status`, { status: 'In Review' });
    await clients.qa.patch(`/issues/${ids[0]}/status`, { status: 'Resolved' });
    const detail = await clients.pm.get(`/sprints/${sp._id}`);
    expect(detail.body.data.summary).toMatchObject({ total: 3, completed: 1, remaining: 2, percent: 33 });
    const series = detail.body.data.burndown.series;
    expect(series.length).toBeGreaterThan(0);
    expect(series[series.length - 1].remaining).toBe(2);
    const done = await clients.pm.post(`/sprints/${sp._id}/complete`, { incomplete: 'backlog' });
    expect(done.status).toBe(200);
    expect(done.body.data.sprint.summary).toEqual({ total: 3, completed: 1, incomplete: 2 });
    expect((await Issue.findById(ids[1])).sprint).toBeNull();
    expect((await clients.pm.patch(`/sprints/${sp._id}`, { name: 'Renamed' })).status).toBe(409);
  });
});

describe('burndown accuracy', () => {
  test('issues finished before the sprint starts count as done, so the last point matches the summary', async () => {
    const { clients, project, ids } = await withIssues();
    await clients.pm.patch(`/issues/${ids[2]}/status`, { status: 'In Progress' });
    await clients.dev.patch(`/issues/${ids[2]}/status`, { status: 'In Review' });
    await clients.qa.patch(`/issues/${ids[2]}/status`, { status: 'Resolved' }); // done before the sprint
    const spRes = await clients.pm.post('/sprints', { name: 'Sprint A', project: project._id, startDate: new Date(), endDate: new Date(Date.now() + 7 * 864e5) }); if (spRes.status !== 201) throw new Error(JSON.stringify(spRes.body)); const sp = spRes.body.data.sprint;
    await clients.pm.post(`/sprints/${sp._id}/issues`, { add: ids });
    await clients.pm.post(`/sprints/${sp._id}/start`);
    const d = (await clients.pm.get(`/sprints/${sp._id}`)).body.data;
    expect(d.summary.remaining).toBe(2);
    expect(d.burndown.series[d.burndown.series.length - 1].remaining).toBe(d.summary.remaining);
  });
});

describe('Workflow E - release preparation', () => {
  test('readiness reflects critical issues; completion needs override', async () => {
    const { clients, project, ids } = await withIssues();
    const rel = (await clients.pm.post('/releases', { version: 'v1.0.0', project: project._id, releaseDate: '2026-12-31' })).body.data.release;
    expect((await clients.pm.post('/releases', { version: 'v1.0.0', project: project._id })).status).toBe(409);
    await clients.pm.post(`/releases/${rel._id}/issues`, { add: ids });
    let d = await clients.pm.get(`/releases/${rel._id}`);
    expect(d.body.data.readiness).toMatchObject({ level: 'blocked', openCritical: 1, total: 3 });
    const blocked = await clients.pm.post(`/releases/${rel._id}/complete`, {});
    expect(blocked.status).toBe(409);
    await clients.dev.patch(`/issues/${ids[0]}/status`, { status: 'In Progress' });
    await clients.dev.patch(`/issues/${ids[0]}/status`, { status: 'In Review' });
    await clients.qa.patch(`/issues/${ids[0]}/status`, { status: 'Resolved' });
    d = await clients.pm.get(`/releases/${rel._id}`);
    expect(d.body.data.readiness.level).toBe('at_risk');
    const notes = await clients.pm.post(`/releases/${rel._id}/generate-notes`, { save: true });
    expect(notes.body.data.releaseNotes).toMatch(/Alpha defect/);
    expect(notes.body.data.releaseNotes).toMatch(/Known open items/);
    expect((await clients.pm.post(`/releases/${rel._id}/complete`, {})).status).toBe(200);
    expect((await clients.pm.delete(`/releases/${rel._id}`)).status).toBe(409);
  });
});

describe('Workflow F - SLA monitoring', () => {
  test('breaches are computed from timestamps and reported', async () => {
    const { clients, ids } = await withIssues();
    await Issue.updateOne({ _id: ids[1] }, { $set: { createdAt: new Date(Date.now() - 30 * 3600 * 1000), responseDeadline: new Date(Date.now() - 26 * 3600 * 1000), resolutionDeadline: new Date(Date.now() - 6 * 3600 * 1000) } }, { timestamps: false });
    const res = await clients.admin.get('/sla/overview');
    expect(res.status).toBe(200);
    expect(res.body.data.breached.map((i) => i._id)).toContain(ids[1]);
    expect(res.body.data.compliance.overall).toBeLessThan(100);
    const scan = await clients.admin.post('/sla/scan');
    expect(scan.body.data.created).toBeGreaterThan(0);
    expect((await clients.admin.post('/sla/scan')).body.data.created).toBe(0); // idempotent
    const policies = await clients.admin.get('/sla/policies');
    const high = policies.body.data.items.find((p) => p.priority === 'High');
    expect((await clients.pm.put(`/sla/policies/${high._id}`, { resolutionTarget: 2 })).status).toBe(403);
    const upd = await clients.admin.put(`/sla/policies/${high._id}`, { resolutionTarget: 2, resolutionUnit: 'hours' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.recalculated).toBeGreaterThan(0);
  });
});

describe('dashboard, analytics, reports', () => {
  test('dashboard KPIs come from the database', async () => {
    const { clients, ids } = await withIssues();
    await clients.pm.patch(`/issues/${ids[1]}/status`, { status: 'In Progress' });
    const r = await clients.admin.get('/dashboard/overview?days=30');
    const k = r.body.data.kpis;
    expect(k).toMatchObject({ totalProjects: 1, activeProjects: 0, totalIssues: 3, openIssues: 2, inProgress: 1, critical: 1, overdue: 0 });
    expect(r.body.data.criticalAlerts).toHaveLength(1);
    const t = await clients.admin.get('/dashboard/trends?days=30');
    expect(t.body.data.byPriority.find((p) => p.name === 'Critical').value).toBe(1);
    expect(t.body.data.createdVsResolved.series.reduce((s, x) => s + x.created, 0)).toBe(3);
    const w = await clients.admin.get('/dashboard/workload');
    expect(w.body.data.items.find((x) => x.name === 'Dev Dani').open).toBe(2);
    expect((await clients.admin.get('/dashboard/overview?from=2026-02-01&to=2026-01-01')).status).toBe(400);
  });
  test('analytics endpoints and filters', async () => {
    const { clients, users } = await withIssues();
    const o = await clients.pm.get('/analytics/overview?days=90');
    expect(o.status).toBe(200);
    expect(o.body.data.totals.created).toBe(3);
    const f = await clients.pm.get(`/analytics/issues?developer=${users.dev._id}&days=30`);
    expect(f.body.data.byPriority.reduce((s, p) => s + p.value, 0)).toBe(2);
    expect((await clients.pm.get('/analytics/sla')).status).toBe(200);
  });
  test('reports return real rows and CSV export is safe', async () => {
    const { clients, project } = await withIssues();
    await clients.pm.post('/issues', { project: project._id, title: '=HYPERLINK("http://evil")', priority: 'Low' });
    expect((await clients.dev.get('/reports?type=project')).status).toBe(403);
    expect((await clients.pm.get('/reports?type=nonsense')).status).toBe(400);
    const rep = await clients.pm.get('/reports?type=project');
    expect(rep.body.data.rows[0]).toMatchObject({ key: 'PAY', total: 4 });
    const csv = await clients.pm.get('/reports/export?type=sla&days=30');
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text).toMatch(/'=HYPERLINK/);
    expect(csv.text).not.toMatch(/,=HYPERLINK/);
    expect((await clients.pm.get('/reports/export?type=priority')).text).toMatch(/Critical/);
  });
});

describe('collaboration and settings', () => {
  test('discussions, saved filters, global search, settings', async () => {
    const { org, users, clients, project } = await withIssues();
    const d = await clients.dev.post('/discussions', { project: project._id, title: 'Retry strategy', body: 'Should we back off exponentially?', mentions: [String(users.pm._id)] });
    expect(d.status).toBe(201);
    const did = d.body.data.discussion._id;
    expect((await clients.qa.post(`/discussions/${did}/replies`, { body: 'Yes please' })).status).toBe(201);
    expect((await clients.qa.patch(`/discussions/${did}`, { title: 'Hijacked' })).status).toBe(403);
    expect((await clients.pm.get(`/projects/${project._id}/discussions`)).body.data.items).toHaveLength(1);
    const outsider = db.api(await db.login(await db.makeUser(org, 'developer', 'Nobody')));
    expect((await outsider.get(`/discussions/${did}`)).status).toBe(404);

    const sf = await clients.dev.post('/saved-filters', { name: 'My criticals', filters: { priority: 'Critical', assignee: 'me' } });
    expect(sf.status).toBe(201);
    expect((await clients.dev.get('/saved-filters')).body.data.items).toHaveLength(1);
    expect((await clients.qa.get('/saved-filters')).body.data.items).toHaveLength(0);

    const s = await clients.dev.get('/search?q=alpha');
    expect(s.body.data.issues[0].title).toBe('Alpha defect');
    expect((await outsider.get('/search?q=alpha')).body.data.issues).toHaveLength(0);

    expect((await clients.pm.patch('/settings/organization', { name: 'Hacked' })).status).toBe(403);
    const upd = await clients.admin.patch('/settings/organization', { name: 'Acme Labs', settings: { publicRegistration: true } });
    expect(upd.body.data.organization.name).toBe('Acme Labs');
    expect((await clients.dev.get('/settings')).body.data.workflow.transitions.Open).toContain('In Progress');
  });
  test('attachments: type and ownership checks', async () => {
    const { clients, project } = await withIssues();
    const id = (await clients.qa.post('/issues', { project: project._id, title: 'Has screenshot', priority: 'Low' })).body.data.issue._id;
    const request = require('supertest');
    const cookie = (await clients.qa.get('/auth/me')).request.header.Cookie;
    const bad = await request(db.app).post(`/api/v1/issues/${id}/attachments`).set('Cookie', cookie).attach('files', Buffer.from('MZ'), { filename: 'evil.exe', contentType: 'application/x-msdownload' });
    expect(bad.status).toBe(400);
    const good = await request(db.app).post(`/api/v1/issues/${id}/attachments`).set('Cookie', cookie).attach('files', Buffer.from('hello'), { filename: '../../shot.txt', contentType: 'text/plain' });
    expect(good.status).toBe(201);
    const att = good.body.data.attachments[0];
    expect(att.filename).toMatch(/^[a-f0-9]{32}\.txt$/);
    expect(att.originalName).toBe('shot.txt');
    const dl = await clients.dev.get(`/issues/${id}/attachments/${att._id}`);
    expect(dl.status).toBe(200);
    await clients.admin.delete(`/issues/${id}/attachments/${att._id}`);
  });
});
