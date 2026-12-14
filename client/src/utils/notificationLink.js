export function notificationLink(n) {
  const id = n.relatedEntityId;
  if (!id) return '/notifications';
  switch (n.relatedEntityType) {
    case 'Issue': return `/issues/${id}`;
    case 'Project': return `/projects/${id}`;
    case 'Sprint': return `/sprints/${id}`;
    case 'Release': return `/releases/${id}`;
    case 'Discussion': return `/discussions/${id}`;
    default: return '/notifications';
  }
}
