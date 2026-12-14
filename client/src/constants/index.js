import { LayoutDashboard, Briefcase, Bell, FolderKanban, ListChecks, Columns3, Timer, Rocket, Users, MessagesSquare, History, BarChart3, FileText, ShieldCheck, UserCog, Settings } from 'lucide-react';

export const STATUSES = ['Open', 'In Progress', 'In Review', 'Resolved', 'Closed'];
export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const ISSUE_TYPES = ['Bug', 'Feature', 'Improvement', 'Security', 'Performance', 'UI/UX'];
export const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Archived'];
export const ROLE_LABELS = { admin: 'Admin', project_manager: 'Project Manager', developer: 'Developer', qa: 'QA / Reporter' };

// Muted, enterprise-grade palette (no neon, no purple).
export const STATUS_COLORS = { Open: '#898B84', 'In Progress': '#C5A46D', 'In Review': '#4F7791', Resolved: '#4F7F5E', Closed: '#303632' };
export const PRIORITY_COLORS = { Critical: '#A23B3B', High: '#B87333', Medium: '#C5A46D', Low: '#898B84' };
export const CHART_COLORS = ['#C5A46D', '#303632', '#4F7791', '#898B84', '#4F7F5E', '#A23B3B'];

export const NAV = [
  { section: 'Overview', items: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/workspace', label: 'My Workspace', icon: Briefcase },
    { to: '/notifications', label: 'Notifications', icon: Bell },
  ] },
  { section: 'Engineering', items: [
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/issues', label: 'All Issues', icon: ListChecks },
    { to: '/kanban', label: 'Kanban Board', icon: Columns3 },
    { to: '/sprints', label: 'Sprint Management', icon: Timer },
    { to: '/releases', label: 'Release Management', icon: Rocket },
  ] },
  { section: 'Collaboration', items: [
    { to: '/team', label: 'Team Members', icon: Users },
    { to: '/discussions', label: 'Discussions', icon: MessagesSquare },
    { to: '/activity', label: 'Activity Timeline', icon: History },
  ] },
  { section: 'Insights', items: [
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/reports', label: 'Reports', icon: FileText, roles: ['admin', 'project_manager', 'qa'] },
    { to: '/sla', label: 'SLA Monitoring', icon: ShieldCheck },
  ] },
  { section: 'Administration', roles: ['admin'], items: [
    { to: '/admin/users', label: 'User Management', icon: UserCog },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] },
];
// Settings is reachable by everyone for profile/notification preferences; only the Administration section is admin-only.
export const SETTINGS_NAV_FOR_ALL = { to: '/settings', label: 'Settings', icon: Settings };

// UI-only mirror of the server permission matrix (used to hide controls). The API still enforces every rule.
const PERMS = {
  'project:create': ['admin', 'project_manager'], 'project:manage': ['admin', 'project_manager'], 'project:delete': ['admin'],
  'issue:create': ['admin', 'project_manager', 'qa'], 'issue:assign': ['admin', 'project_manager'], 'issue:delete': ['admin', 'project_manager'], 'issue:bulk': ['admin', 'project_manager'],
  'sprint:manage': ['admin', 'project_manager'], 'release:manage': ['admin', 'project_manager'], 'user:manage': ['admin'], 'sla:manage': ['admin'], 'settings:manage': ['admin'],
};
export const can = (user, perm) => Boolean(user && (PERMS[perm] || []).includes(user.role));
