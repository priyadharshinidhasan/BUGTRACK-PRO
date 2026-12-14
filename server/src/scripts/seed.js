/* Development seed. Refuses to run in production and never touches an existing database unless --reset is passed.
 * Usage: npm run seed            (only when the database is empty)
 *        npm run seed -- --reset (wipes bugtrack_pro collections first)
 */
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { connectDB } = require('../config/db');
const M = require('../models');
const { DEFAULT_SLA, DONE_STATUSES } = require('../config/constants');
const { computeDeadlines } = require('../services/slaService');

const DEMO_PASSWORD = 'Demo@12345';
const DAY = 864e5; const HOUR = 36e5;
let seedState = 42;
const rnd = () => { seedState = (seedState * 1664525 + 1013904223) % 4294967296; return seedState / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));

async function main() {
  if (env.isProd) throw new Error('Refusing to seed demo data in production.');
  await connectDB();
  const reset = process.argv.includes('--reset');
  if (await M.User.countDocuments()) {
    if (!reset) throw new Error('Database already has data. Re-run with --reset to wipe and reseed (development only).');
    const mongoose = require('mongoose');
    const cols = await mongoose.connection.db.collections();
    for (const c of cols) await c.deleteMany({});
  }

  const org = await M.Organization.create({ name: 'Northwind Software', description: 'Fictional demo organisation for BUGTRACK PRO.', settings: { publicRegistration: false } });
  const policies = await M.SLAPolicy.insertMany(DEFAULT_SLA.map((d) => ({ ...d, name: `${d.priority} priority SLA`, organization: org._id })));
  const policyFor = (p) => policies.find((x) => x.priority === p);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mk = (name, email, role) => M.User.create({ name, email, role, organization: org._id, passwordHash: hash, passwordChangedAt: new Date(0), lastLoginAt: new Date() });
  const admin = await mk('Aarav Admin', 'admin@bugtrack.demo', 'admin');
  const pm = await mk('Meera Nair', 'pm@bugtrack.demo', 'project_manager');
  const dev1 = await mk('Kiran Rao', 'dev1@bugtrack.demo', 'developer');
  const dev2 = await mk('Sana Iyer', 'dev2@bugtrack.demo', 'developer');
  const qa = await mk('Tara Menon', 'qa@bugtrack.demo', 'qa');
  const team = [pm, dev1, dev2, qa];

  const now = Date.now();
  const projects = await M.Project.insertMany([
    { name: 'Atlas Payments', projectKey: 'ATL', description: 'Checkout, invoicing and payment reconciliation services.', owner: pm._id, members: [pm, dev1, dev2, qa].map((u) => u._id), startDate: new Date(now - 80 * DAY), endDate: new Date(now + 40 * DAY), status: 'Active', priority: 'High', organization: org._id },
    { name: 'Beacon Mobile App', projectKey: 'BCN', description: 'Customer-facing iOS and Android application.', owner: pm._id, members: [pm, dev1, qa].map((u) => u._id), startDate: new Date(now - 50 * DAY), endDate: new Date(now + 70 * DAY), status: 'Active', priority: 'Medium', organization: org._id },
    { name: 'Compass Analytics', projectKey: 'CMP', description: 'Internal reporting and data pipeline tooling.', owner: pm._id, members: [pm, dev2, qa].map((u) => u._id), startDate: new Date(now + 5 * DAY), endDate: new Date(now + 120 * DAY), status: 'Planning', priority: 'Low', organization: org._id },
  ]);
  const [atlas, beacon, compass] = projects;

  const titles = {
    ATL: ['Checkout button unresponsive on Safari', 'Duplicate invoice emails after retry', 'Refund API returns 500 for partial refunds', 'Currency rounding off by one cent', 'Webhook signature validation skipped', 'Payment page slow on 3G', 'Reconciliation report misses weekend batches', 'Card form loses focus on mobile', 'Add Apple Pay support', 'Improve error copy on declined cards', 'Token refresh fails after idle session', 'Stripe sandbox keys leaked in logs'],
    BCN: ['App crashes on launch on Android 12', 'Push notifications arrive twice', 'Dark mode text unreadable on profile screen', 'Biometric login fails after OS update', 'Offline sync drops last edit', 'Onboarding carousel skips step 3', 'Add pull-to-refresh on orders', 'Image upload exceeds memory on old devices'],
    CMP: ['Define ingestion schema for event stream', 'Dashboard query exceeds timeout', 'Export to CSV truncates unicode', 'Add role-based report sharing'],
  };
  const types = ['Bug', 'Bug', 'Bug', 'Performance', 'Security', 'UI/UX', 'Improvement', 'Feature'];
  const issues = []; let seq = 0;
  const devsFor = { ATL: [dev1, dev2], BCN: [dev1], CMP: [dev2] };
  for (const project of projects) {
    for (const title of titles[project.projectKey]) {
      seq += 1;
      const forceCritical = [2, 9, 15].includes(seq);
      const priority = forceCritical ? 'Critical' : rnd() < 0.12 ? 'Critical' : rnd() < 0.35 ? 'High' : rnd() < 0.7 ? 'Medium' : 'Low';
      const age = between(1, project.projectKey === 'CMP' ? 3 : 85);
      const createdAt = new Date(now - age * DAY - between(0, 20) * HOUR);
      const roll = rnd();
      const status = forceCritical ? (seq === 9 ? 'In Progress' : 'Open') : project.projectKey === 'CMP' ? 'Open' : roll < 0.28 ? 'Open' : roll < 0.5 ? 'In Progress' : roll < 0.62 ? 'In Review' : roll < 0.88 ? 'Resolved' : 'Closed';
      const assignee = rnd() < 0.9 ? pick(devsFor[project.projectKey]) : null;
      const policy = policyFor(priority);
      const dl = computeDeadlines(policy, createdAt);
      const done = DONE_STATUSES.includes(status);
      const resolveHours = between(2, priority === 'Low' ? 150 : 40);
      const resolvedAt = done ? new Date(Math.min(createdAt.getTime() + resolveHours * HOUR, now - HOUR)) : undefined;
      const firstResponseAt = status !== 'Open' || rnd() < 0.5 ? new Date(createdAt.getTime() + between(1, 10) * HOUR) : undefined;
      const dueDate = done ? undefined : rnd() < 0.7 ? new Date(now + between(-6, 14) * DAY) : undefined;
      issues.push({
        issueKey: `BT-${String(seq).padStart(3, '0')}`, title, project: project._id, organization: org._id, type: pick(types), priority, status,
        category: pick(['Frontend', 'Backend', 'Database', 'Infrastructure']), labels: pick([['regression'], ['customer-reported'], ['tech-debt'], []]),
        reporter: qa._id, assignee: assignee && assignee._id, watchers: [qa._id, ...(assignee ? [assignee._id] : [])], dueDate,
        estimatedEffort: between(1, 16), description: `${title}. Observed during regression testing of the ${project.name} release candidate.`,
        environment: pick(['Production', 'Staging', 'QA build 2.4.1']), reproductionSteps: '1. Open the affected screen\n2. Perform the action\n3. Observe the failure',
        expectedResult: 'The action completes successfully.', actualResult: 'The action fails or behaves inconsistently.',
        slaPolicy: policy._id, responseDeadline: dl.responseDeadline, resolutionDeadline: dl.resolutionDeadline, firstResponseAt, resolvedAt,
        reopenCount: done && rnd() < 0.12 ? 1 : 0, createdAt, updatedAt: resolvedAt || createdAt,
      });
    }
  }
  const created = await M.Issue.insertMany(issues, { timestamps: false });
  await M.Counter.create({ organization: org._id, name: 'issue', seq });

  const logs = []; const comments = []; const notes = [];
  created.forEach((i) => {
    logs.push({ actor: qa._id, action: 'issue.created', entityType: 'Issue', entityId: i._id, project: i.project, organization: org._id, summary: `Created ${i.issueKey}: ${i.title}`, createdAt: i.createdAt });
    if (i.status !== 'Open') {
      const path = ['In Progress', 'In Review', 'Resolved', 'Closed'];
      let from = 'Open'; let t = i.firstResponseAt ? i.firstResponseAt.getTime() : i.createdAt.getTime() + HOUR;
      for (const s of path) {
        const to = s;
        if (path.indexOf(to) > path.indexOf(i.status)) break;
        const at = to === i.status && i.resolvedAt && DONE_STATUSES.includes(to) ? i.resolvedAt : new Date(t);
        logs.push({ actor: (i.assignee && String(i.assignee) === String(dev2._id) ? dev2 : dev1)._id, action: 'issue.status_changed', entityType: 'Issue', entityId: i._id, project: i.project, organization: org._id, changes: { status: { from, to } }, summary: `${i.issueKey} moved ${from} → ${to}`, createdAt: at });
        from = to; t += between(2, 12) * HOUR;
      }
      comments.push({ issue: i._id, author: i.assignee || dev1._id, content: pick(['Reproduced locally, looking into the root cause.', 'Fix is up for review.', 'Could not reproduce on staging, need more details.', 'Root cause found: missing null check.']), createdAt: new Date(i.createdAt.getTime() + 3 * HOUR) });
    }
    if (i.assignee && !DONE_STATUSES.includes(i.status)) notes.push({ recipient: i.assignee, actor: pm._id, type: 'assignment', message: `Meera Nair assigned ${i.issueKey} to you`, relatedEntityType: 'Issue', relatedEntityId: i._id, project: i.project, isRead: rnd() < 0.5 });
  });
  logs.push({ actor: admin._id, action: 'project.created', entityType: 'Project', entityId: atlas._id, project: atlas._id, organization: org._id, summary: 'Created project Atlas Payments (ATL)', createdAt: new Date(now - 80 * DAY) });
  await M.Comment.insertMany(comments, { timestamps: false });

  // Sprints: one completed (history), one active, one planned - all for Atlas
  const atlIssues = created.filter((i) => String(i.project) === String(atlas._id));
  const old = atlIssues.slice(0, 4); const act = atlIssues.slice(4, 10); const planned = atlIssues.slice(10, 12);
  const s1 = await M.Sprint.create({ name: 'Sprint 1 - Stabilise checkout', goal: 'Fix the highest-impact checkout defects.', project: atlas._id, organization: org._id, startDate: new Date(now - 42 * DAY), endDate: new Date(now - 28 * DAY), status: 'Completed', members: [dev1._id, dev2._id], createdBy: pm._id, startedAt: new Date(now - 42 * DAY), completedAt: new Date(now - 28 * DAY), scopeAtStart: old.length, summary: { total: old.length, completed: old.filter((i) => DONE_STATUSES.includes(i.status)).length, incomplete: old.filter((i) => !DONE_STATUSES.includes(i.status)).length } });
  const s2 = await M.Sprint.create({ name: 'Sprint 2 - Reconciliation', goal: 'Make nightly reconciliation reliable.', project: atlas._id, organization: org._id, startDate: new Date(now - 5 * DAY), endDate: new Date(now + 9 * DAY), status: 'Active', members: [dev1._id, dev2._id], createdBy: pm._id, startedAt: new Date(now - 5 * DAY), scopeAtStart: act.length });
  const s3 = await M.Sprint.create({ name: 'Sprint 3 - Payment methods', goal: 'Add wallet payments.', project: atlas._id, organization: org._id, startDate: new Date(now + 10 * DAY), endDate: new Date(now + 24 * DAY), status: 'Planned', members: [dev1._id], createdBy: pm._id });
  await M.Issue.updateMany({ _id: { $in: old.map((i) => i._id) } }, { $set: { sprint: s1._id } }, { timestamps: false });
  await M.Issue.updateMany({ _id: { $in: act.map((i) => i._id) } }, { $set: { sprint: s2._id } }, { timestamps: false });
  await M.Issue.updateMany({ _id: { $in: planned.map((i) => i._id) } }, { $set: { sprint: s3._id } }, { timestamps: false });
  logs.push({ actor: pm._id, action: 'sprint.started', entityType: 'Sprint', entityId: s2._id, project: atlas._id, organization: org._id, summary: `Started sprint ${s2.name}`, createdAt: new Date(now - 5 * DAY) });

  // Releases
  const r1 = await M.Release.create({ version: 'v1.0.0', name: 'General availability', description: 'First public release of Atlas Payments.', project: atlas._id, organization: org._id, status: 'Completed', releaseDate: new Date(now - 30 * DAY), completedAt: new Date(now - 30 * DAY), createdBy: pm._id, releaseNotes: '# Release v1.0.0\n\nFirst stable release.' });
  const r2 = await M.Release.create({ version: 'v1.1.0', name: 'Reconciliation & wallets', description: 'Reliable reconciliation plus wallet payments.', project: atlas._id, organization: org._id, status: 'Planned', releaseDate: new Date(now + 21 * DAY), createdBy: pm._id });
  await M.Issue.updateMany({ _id: { $in: old.map((i) => i._id) } }, { $set: { release: r1._id } }, { timestamps: false });
  await M.Issue.updateMany({ _id: { $in: [...act, ...planned].map((i) => i._id) } }, { $set: { release: r2._id } }, { timestamps: false });
  logs.push({ actor: pm._id, action: 'release.created', entityType: 'Release', entityId: r2._id, project: atlas._id, organization: org._id, summary: 'Created release v1.1.0', createdAt: new Date(now - 3 * DAY) });

  await M.Discussion.create({ project: atlas._id, organization: org._id, title: 'Retry strategy for failed webhooks', body: 'Should we move to exponential backoff with jitter before launch?', author: pm._id, replies: [{ author: dev1._id, body: 'Yes - fixed intervals caused a thundering herd in staging.' }], lastActivityAt: new Date() });
  await M.Notification.insertMany(notes.slice(0, 30));
  await M.ActivityLog.insertMany(logs);

  console.log(`Seeded organisation "${org.name}": ${created.length} issues, 3 projects, 3 sprints, 2 releases.`);
  console.log(`Demo password for all demo accounts: ${DEMO_PASSWORD}`);
  console.log('Accounts: admin@bugtrack.demo, pm@bugtrack.demo, dev1@bugtrack.demo, dev2@bugtrack.demo, qa@bugtrack.demo');
  process.exit(0);
}
main().catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });
