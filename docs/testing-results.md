# Testing results

Executed locally on 29 December 2026:

- `npm run db:migrate` — 4 migrations applied; `npm run db:check` — "Database is up to date".
- `npm run db:seed -- --reset` — passed: 3 facilities, 11 staff, 61 patients (2 with app logins), 310 appointments, 259 visits, 234 prescriptions, 148 lab requests, 143 home health readings, 26 reminders, 2 uploaded reports. Running it again without `--reset` refuses, as intended.
- Frontend production build, i18n check (English/Tamil complete, no hard-coded text) and backend import check — passed.
- Browser checks: patient dashboard, health readings (add → refresh → remove; removal is a soft delete), family view (Amma), Tamil, notifications, display settings, staff calendar, visit history (search and date filter), doctor profile edit, patient registration with empty state, uploaded report viewer, About page, admin dashboard.
- Server restart: theme, sidebar setting and a new reading were still there after restarting the API and clearing the browser cache.

Earlier results (1 November 2026) used seed scripts that have since been replaced by `npm run db:seed`.

Not executed: Playwright/browser E2E, Atlas integration, Render deployment smoke test, and dependency vulnerability audit. These need an isolated deployed/test environment.
