# RHMS — rules for working on this project

Every feature change must include a database migration and an updated seed script. No feature may use hard-coded or mock data. Do not use the words demo, test, sample, dummy or mock anywhere in the UI.

## Database workflow

- MongoDB + Mongoose. Models: `backend/src/models`. Migrations: `backend/migrations` (`migrate-mongo`).
- A schema change (new collection, field, index or data reshape) needs a **new** migration:
  `npm run db:new -w backend -- <short-name>`, then write `up` and `down`.
- Never edit a migration that has already run. Never change the database by hand.
- Models do not build indexes (`autoIndex` is off). Declare the index on the model **and** create it in the migration.
- After changing a schema:
  1. `npm run db:migrate`
  2. `npm run db:check` (must say "Database is up to date")
  3. update the builders in `backend/src/seed/` and run `npm run db:seed -- --reset`
  4. `npm run db:docs` to refresh `docs/DATABASE.md`
- Medical records are soft-deleted (`deletedAt` / `deletedBy` via `models/plugins/soft-delete.js`); never hard-delete them.
- In production the server refuses to start while migrations are pending (`render.yaml` runs `db:migrate` first).

## Data and wording

- Every screen reads from and writes to the database. No arrays of made-up records in the frontend.
- New users see a helpful empty state, never placeholder rows.
- Seed data is realistic and fictional; nothing in the app may say it was seeded.
- All UI text goes through i18n (`frontend/src/i18n/locales/en.json` and `ta.json`); run `npm run i18n:check -w frontend`.
- Clinical words such as "lab test" and "blood sample" are fine; the banned words above are about product wording.

## Secrets

- Credentials and API keys live only in `backend/.env` (template: `backend/.env.example`). Never in code, docs or commit messages.

## Do not break

- Reminders (engine, channels, history), family accounts, English/Tamil, health tracking.
