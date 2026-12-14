const ROLES = { ADMIN: 'admin', PM: 'project_manager', DEV: 'developer', QA: 'qa' };
const ROLE_LIST = Object.values(ROLES);
const ROLE_LABELS = { admin: 'Admin', project_manager: 'Project Manager', developer: 'Developer', qa: 'QA / Reporter' };

const ISSUE_TYPES = ['Bug', 'Feature', 'Improvement', 'Security', 'Performance', 'UI/UX'];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'In Progress', 'In Review', 'Resolved', 'Closed'];
const DONE_STATUSES = ['Resolved', 'Closed'];
const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Archived'];
const SPRINT_STATUSES = ['Planned', 'Active', 'Completed'];
const RELEASE_STATUSES = ['Planned', 'Active', 'Completed'];
const LINK_TYPES = ['blocks', 'is_blocked_by', 'relates_to'];

// Every transition the workflow knows about.
const TRANSITIONS = {
  Open: ['In Progress', 'Closed'],
  'In Progress': ['Open', 'In Review'],
  'In Review': ['In Progress', 'Resolved', 'Open'],
  Resolved: ['Closed', 'Open', 'In Progress'],
  Closed: ['Open'],
};

// Role-specific subset ("from>to"). Admin and Project Manager may use every transition above.
const ROLE_TRANSITIONS = {
  developer: ['Open>In Progress', 'In Progress>Open', 'In Progress>In Review', 'In Review>In Progress'],
  qa: [
    'In Review>Resolved', 'In Review>In Progress', 'In Review>Open',
    'Resolved>Open', 'Resolved>Closed', 'Resolved>In Progress', 'Closed>Open', 'Open>Closed',
  ],
};

// Moving back to one of these from a "later" state needs an explanation.
const REOPEN_FROM = ['Resolved', 'Closed'];
const REASON_REQUIRED = (from, to) => (REOPEN_FROM.includes(from) && ['Open', 'In Progress'].includes(to)) || (from === 'In Review' && to === 'Open');

const DEFAULT_SLA = [
  { priority: 'Critical', responseTarget: 1, responseUnit: 'hours', resolutionTarget: 8, resolutionUnit: 'hours' },
  { priority: 'High', responseTarget: 4, responseUnit: 'hours', resolutionTarget: 24, resolutionUnit: 'hours' },
  { priority: 'Medium', responseTarget: 8, responseUnit: 'hours', resolutionTarget: 3, resolutionUnit: 'days' },
  { priority: 'Low', responseTarget: 24, responseUnit: 'hours', resolutionTarget: 5, resolutionUnit: 'days' },
];

const NOTIFICATION_TYPES = [
  'assignment', 'reassignment', 'status_change', 'priority_change', 'comment', 'mention',
  'critical_issue', 'deadline_upcoming', 'deadline_overdue', 'sla_breach', 'sprint_update', 'release_update', 'discussion',
];

module.exports = {
  ROLES, ROLE_LIST, ROLE_LABELS, ISSUE_TYPES, PRIORITIES, STATUSES, DONE_STATUSES, PROJECT_STATUSES,
  SPRINT_STATUSES, RELEASE_STATUSES, LINK_TYPES, TRANSITIONS, ROLE_TRANSITIONS, REASON_REQUIRED, REOPEN_FROM,
  DEFAULT_SLA, NOTIFICATION_TYPES,
};
