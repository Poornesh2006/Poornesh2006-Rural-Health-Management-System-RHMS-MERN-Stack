# Production readiness

The API does not insert accounts, patients, stock, schedules, templates, or other content at startup. Provision all production records through authenticated, approved workflows.

Before using RHMS with any real patient information, provision the first administrator through a reviewed operational process, populate clinical catalogues only from approved local sources, configure retention/consent policies, perform a privacy impact assessment, and obtain independent legal, security, and clinical governance approval. This project does not claim regulatory compliance.

Never run `npm run db:seed` against a production database: it creates fictional patients and staff (it refuses unless `--force` is given). Production databases are set up with `npm run db:migrate` only, then `npm run bootstrap:admin` for the first administrator. `npm run db:check` must report "Database is up to date" before each release.
