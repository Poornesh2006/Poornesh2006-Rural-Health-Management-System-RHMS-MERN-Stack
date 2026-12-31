# Database backup and restore

## What a backup is

Settings, **Backup center**, **Create backup** saves every collection, uploaded reports and indexes included, in one file (`BKP-….rhmsbackup`). Download it at once: a hosted server does not keep files after a restart.

- The file is packed and encrypted with AES-256-GCM. The key is made from `BACKUP_ENCRYPTION_KEY` and is not in the file. A changed or incomplete file is refused.
- After saving, the app opens the file again and counts every record.
- Left out: sign-in sessions, password-reset codes, one-time codes and counters of tries. After a restore, people sign in again with their password.
- Only administrators can make or download a backup. Both are written to `auditlogs`.
- The copy is made while the clinic works, so a record saved during those seconds may be missing. Make backups at a quiet time.

**Without the key the backup is worthless.** Keep a copy of `BACKUP_ENCRYPTION_KEY` (of the server that made the backup) in a safe place, not beside the backup. Files made with an older key need the older key.

## Check a backup

    npm run db:restore -w backend -- path/to/BKP-….rhmsbackup

For a backup of the live site, add `--key-from` and the private settings file that holds the live key.

## Restore

    npm run db:restore -w backend -- path/to/BKP-….rhmsbackup --to "mongodb://localhost:27017/rhms_restored"

The command checks the whole file first and refuses a database that is not empty, so it can never write over the clinic's data. Then run `npm run db:check` against the new database and point `MONGODB_URI` to it.

## Old backups

Files ending in `.json.enc` were made before 31 December 2026. They are **not encrypted** and hold the key they were made with. Delete them, and change `BACKUP_ENCRYPTION_KEY` if such a file ever left the computer.

## For a real clinic

Use the daily backups of a paid MongoDB Atlas plan as well. Backups from this button are made by hand.
