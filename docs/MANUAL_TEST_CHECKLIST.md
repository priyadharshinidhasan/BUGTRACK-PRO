# Manual workflow checklist

Seed first (`npm run seed`) and sign in with the demo accounts from the README. Tick each box only after you have actually done it in the browser.
Record the date and result in the table at the end. Nothing here is pre-ticked.

## A. Admin onboarding (admin@bugtrack.demo)
- [ ] Sign in, land on the Dashboard with non-empty KPIs.
- [ ] Projects → New project (key `ORN`). Try a duplicate key `ATL` → error shown.
- [ ] Open the project → Members → add two people. Edit deadline.
- [ ] User Management → add a member without password → one-time invitation link appears; open it in a private window and set a password.
- [ ] Sign in as that member: they see only projects they belong to.

## B. Bug reporting (qa@bugtrack.demo)
- [ ] New issue with an empty title → inline validation error, nothing sent.
- [ ] Type a title similar to an existing one → "Possible duplicates" appears.
- [ ] Create the issue → key is `BT-0xx`, appears in All Issues, Dashboard counts change after refresh.
- [ ] Assignee receives a notification (check as dev1@bugtrack.demo).

## C. Issue resolution (dev1@bugtrack.demo → qa@bugtrack.demo)
- [ ] My Workspace shows assigned issues; filter "Overdue".
- [ ] Open issue → status dropdown only offers allowed moves (no Resolved/Closed for developer).
- [ ] Open → In Progress → comment with an @mention → In Review.
- [ ] As QA: In Review → Resolved. Then Resolved → Open requires an explanation, which appears as a comment.
- [ ] Issue History tab lists every change; Analytics resolved count increases.

## D. Kanban
- [ ] Drag a card to a legal column → toast, still there after reload.
- [ ] Drag a card to an illegal column (e.g. Open → Resolved) → card snaps back with a clear error.
- [ ] Filter by project/priority/assignee and search.

## E. Sprint (pm@bugtrack.demo)
- [ ] Create sprint, add issues, start it (an empty sprint refuses), update issue statuses, see burndown/progress change.
- [ ] Complete the sprint, choose where unfinished issues go.

## F. Release
- [ ] Create release, add issues, see "Blocked by N open critical issue(s)".
- [ ] Generate notes, edit, save. Complete: refused until critical issues are resolved (or explicit override).

## G. SLA (admin)
- [ ] SLA page shows compliance and breached list; edit the High policy → open issues are recalculated.
- [ ] "Run breach scan" creates notifications once (a second run creates none).

## Cross-cutting
- [ ] Developer cannot open /admin/users (redirected) and API returns 403 for admin endpoints.
- [ ] Session expiry: delete the cookie, perform an action → returned to login with a message.
- [ ] Mobile width (≤ 400px): sidebar becomes a drawer, tables scroll horizontally, modals are usable.
- [ ] Reports → generate each type; Export CSV opens in a spreadsheet with the same rows.
- [ ] Browser console shows no errors on each sidebar page.

| Date | Tester | Workflows passed | Notes / defects |
|------|--------|------------------|-----------------|
|      |        |                  |                 |
