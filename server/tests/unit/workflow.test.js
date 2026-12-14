const { canTransition, allowedTransitions } = require('../../src/services/permissionHelpers');
const { REASON_REQUIRED, TRANSITIONS } = require('../../src/config/constants');
const { can } = require('../../src/config/permissions');
const { computeDeadlines, evaluate, toMs } = require('../../src/services/slaService');
const { toCsv, cell } = require('../../src/utils/csv');
const { similarity, tokens, suggestPriority } = require('../../src/services/issueService');
const { parseRange, escapeRegex } = require('../../src/utils/helpers');

describe('status workflow', () => {
  test('every role respects the base transition graph', () => {
    expect(canTransition('admin', 'Open', 'Resolved')).toBe(false);
    expect(canTransition('project_manager', 'Open', 'In Progress')).toBe(true);
    expect(canTransition('admin', 'Closed', 'Open')).toBe(true);
  });
  test('developers cannot resolve or close', () => {
    expect(canTransition('developer', 'Open', 'In Progress')).toBe(true);
    expect(canTransition('developer', 'In Progress', 'In Review')).toBe(true);
    expect(canTransition('developer', 'In Review', 'Resolved')).toBe(false);
    expect(canTransition('developer', 'Resolved', 'Closed')).toBe(false);
  });
  test('QA verifies fixes and can reopen', () => {
    expect(canTransition('qa', 'In Review', 'Resolved')).toBe(true);
    expect(canTransition('qa', 'Resolved', 'Open')).toBe(true);
    expect(canTransition('qa', 'Open', 'In Progress')).toBe(false);
  });
  test('reopening needs a reason', () => {
    expect(REASON_REQUIRED('Resolved', 'Open')).toBe(true);
    expect(REASON_REQUIRED('In Review', 'Open')).toBe(true);
    expect(REASON_REQUIRED('Open', 'In Progress')).toBe(false);
  });
  test('allowedTransitions is a subset of the graph', () => {
    Object.keys(TRANSITIONS).forEach((from) => allowedTransitions('developer', from).forEach((to) => expect(TRANSITIONS[from]).toContain(to)));
  });
});

describe('permissions matrix', () => {
  test('only admins manage users and SLA settings', () => {
    expect(can('admin', 'user:manage')).toBe(true);
    ['project_manager', 'developer', 'qa'].forEach((r) => { expect(can(r, 'user:manage')).toBe(false); expect(can(r, 'sla:manage')).toBe(false); });
  });
  test('developers cannot create issues or manage sprints', () => {
    expect(can('developer', 'issue:create')).toBe(false);
    expect(can('developer', 'sprint:manage')).toBe(false);
    expect(can('qa', 'issue:create')).toBe(true);
  });
});

describe('SLA calculation (calendar time)', () => {
  const policy = { _id: 'p1', responseTarget: 4, responseUnit: 'hours', resolutionTarget: 3, resolutionUnit: 'days' };
  const t0 = new Date('2026-01-01T00:00:00Z');
  test('deadlines are start + target', () => {
    const d = computeDeadlines(policy, t0);
    expect(d.responseDeadline.toISOString()).toBe('2026-01-01T04:00:00.000Z');
    expect(d.resolutionDeadline.toISOString()).toBe('2026-01-04T00:00:00.000Z');
    expect(toMs(1, 'days')).toBe(86400000);
  });
  test('evaluation uses persisted timestamps only', () => {
    const base = { createdAt: t0, ...computeDeadlines(policy, t0) };
    expect(evaluate(base, new Date('2026-01-01T01:00:00Z')).response).toBe('pending');
    expect(evaluate(base, new Date('2026-01-01T05:00:00Z')).response).toBe('breached');
    expect(evaluate({ ...base, firstResponseAt: new Date('2026-01-01T03:00:00Z') }, new Date('2026-02-01')).response).toBe('met');
    expect(evaluate({ ...base, firstResponseAt: new Date('2026-01-01T06:00:00Z') }, new Date('2026-02-01')).response).toBe('breached');
    expect(evaluate({ ...base, resolvedAt: new Date('2026-01-02T00:00:00Z') }, new Date('2026-02-01')).resolution).toBe('met');
    expect(evaluate(base, new Date('2026-01-05T00:00:00Z')).resolution).toBe('breached');
    expect(evaluate(base, new Date('2026-01-03T20:00:00Z')).resolution).toBe('at_risk');
  });
  test('no policy means no SLA', () => {
    expect(evaluate({ createdAt: t0 }).breached).toBe(false);
  });
});

describe('CSV export safety', () => {
  test('quotes commas and neutralises formulas', () => {
    expect(cell('a,b')).toBe('"a,b"');
    expect(cell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(cell('say "hi"')).toBe('"say ""hi"""');
    expect(toCsv([{ key: 'a', label: 'A' }], [{ a: 1 }, { a: '@x' }])).toBe("A\r\n1\r\n'@x");
  });
});

describe('assistive helpers', () => {
  test('duplicate similarity ranks near-identical titles higher', () => {
    const a = tokens('Login button unresponsive on Safari');
    expect(similarity(a, tokens('Login button not responding in Safari browser'))).toBeGreaterThan(0.3);
    expect(similarity(a, tokens('Quarterly invoice export fails'))).toBeLessThan(0.1);
  });
  test('priority suggestion is explainable and labelled as a recommendation', () => {
    const r = suggestPriority({ severity: 'blocker', affectedUsers: 5000, securityImpact: true });
    expect(r.suggested).toBe('Critical');
    expect(r.reasons.length).toBeGreaterThan(1);
    expect(r.note).toMatch(/recommendation/i);
    expect(suggestPriority({ severity: 'cosmetic' }).suggested).toBe('Low');
  });
  test('date range validation and regex escaping', () => {
    expect(() => parseRange({ from: '2026-02-01', to: '2026-01-01' })).toThrow(/before/);
    expect(() => parseRange({ from: 'nope' })).toThrow(/Invalid/);
    expect(escapeRegex('a.b*c')).toBe('a\\.b\\*c');
  });
});
