# BUGTRACK PRO API reference
Base URL `http://localhost:5000/api/v1`. Auth: HttpOnly cookie `bt_token` (set by login) or `Authorization: Bearer <jwt>`.
Roles: **A**dmin, **M**anager (project_manager), **D**eveloper, **Q**A. "All" = any signed-in user. Everything is scoped to the caller's organisation and, for non-admins, to projects they belong to.
Pagination: `?page=1&limit=20` → `data.pagination {page,limit,total,pages}`.

## Auth
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | /auth/register | public | First user creates the org as Admin; afterwards only if public registration is enabled |
| POST | /auth/login | public | `{email,password,remember?}`; rate limited |
| POST | /auth/logout | All | |
| GET | /auth/me | All | |
| PATCH | /auth/me | All | name, avatar URL, notificationPrefs |
| PATCH | /auth/change-password | All | invalidates other sessions |
| POST | /auth/forgot-password | public | always 200 |
| POST | /auth/reset-password | public | `{token,password}` single use |

## Users
GET /users (All; filters `role,isActive,q`) · POST /users (A; no password → invite link) · GET /users/:id (All) · PATCH /users/:id (A) · PATCH /users/:id/status (A)

## Projects
GET /projects (`q,status,sort,page,limit`) · POST (A,M) · GET /:id · PATCH /:id (A,M) · DELETE /:id (A; archived + `{confirmKey}`) · GET /:id/members · POST /:id/members (A,M) `{userIds}` · DELETE /:id/members/:userId (A,M; blocked while they hold open issues) · GET /:id/discussions

## Issues
GET /issues (`project,status,priority,type,assignee(me|unassigned|id),reporter,sprint,release,q,overdue,backlog,label,dueFrom,dueTo,sort,page,limit`; comma-separate multiple values) · POST (A,M,Q) · GET /:id · PATCH /:id (field-level rules by role) · DELETE /:id (A,M) · PATCH /:id/status `{status,reason?}` · PATCH /:id/assign (A,M) · POST /bulk-update (A,M) `{ids[≤100],patch}` · GET /:id/history · POST|DELETE /:id/watch · POST /:id/links · DELETE /:id/links/:otherId · GET /duplicates?project&title · POST /suggest-priority · POST /:id/attachments (multipart `files`, ≤5 MB, png/jpg/gif/webp/pdf/txt/csv/json) · GET|DELETE /:id/attachments/:attachmentId
Comments: GET|POST /issues/:id/comments · PATCH|DELETE /comments/:id (author only)

## Dashboard / analytics / reports
GET /dashboard/overview|trends|workload (`days=7|30|90` or `from,to`, `project`) · GET /analytics/overview|issues|workload|sla (`from,to|days,project,developer,priority,status`) · GET /reports?type=project|developer_performance|issue_status|priority|sprint|monthly|sla (A,M,Q) · GET /reports/export?type=… (CSV)

## Sprints / releases
Sprints: GET / · POST / (A,M) · GET /:id (stats + burndown) · PATCH /:id · POST /:id/start · POST /:id/complete `{incomplete:"backlog"|sprintId}` · POST /:id/issues `{add[],remove[]}`
Releases: GET / · POST / · GET /:id (readiness) · PATCH /:id · DELETE /:id · POST /:id/issues · POST /:id/generate-notes `{save?}` · POST /:id/complete `{force?}`

## Other
Notifications: GET /notifications (`unread=true`) · PATCH /:id/read · PATCH /read-all
SLA: GET /sla/policies · PUT /sla/policies/:id (A) · GET /sla/overview · POST /sla/scan (A)
Activity: GET /activity (`project,actor,action,entityType,from,to`) — Admin sees the whole audit trail; others only their projects
Discussions: GET|POST /discussions · GET|PATCH|DELETE /discussions/:id · POST /:id/replies · PATCH|DELETE /:id/replies/:replyId
Search & filters: GET /search?q= · GET|POST /saved-filters · DELETE /saved-filters/:id
Settings: GET /settings · PATCH /settings/organization (A)
Health: GET /health

## Status workflow
Open → In Progress | Closed · In Progress → Open | In Review · In Review → In Progress | Resolved | Open · Resolved → Closed | Open | In Progress · Closed → Open.
Developers: Open↔In Progress, In Progress↔In Review (own issues only). QA: In Review→Resolved/In Progress/Open, Resolved→Open/Closed/In Progress, Closed→Open, Open→Closed. Admin/Manager: all of the above.
`reason` (≥3 chars) is required when reopening (Resolved/Closed → Open/In Progress) or sending In Review → Open.
