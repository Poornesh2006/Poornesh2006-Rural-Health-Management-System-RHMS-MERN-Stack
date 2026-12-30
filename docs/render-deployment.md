# Putting RHMS online

Website and server run on Render, the database on MongoDB Atlas. All have free plans.

## First time

1. Make accounts at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register), [Render](https://dashboard.render.com/register) (choose "Sign in with GitHub"), [Brevo](https://www.brevo.com) for email and [Twilio](https://www.twilio.com/try-twilio) for SMS.
2. In Atlas, create a free cluster and a database user. Under Network Access allow `0.0.0.0/0`, because free Render servers have no fixed address. The long database password is what protects it.
3. Create the private settings file, then fill in its first part:

   ```powershell
   node scripts/go-live.mjs keys
   ```

4. Prepare the database, then deploy:

   ```powershell
   node scripts/go-live.mjs database
   ```

   ```powershell
   node scripts/go-live.mjs deploy
   ```

`node scripts/go-live.mjs status` shows both addresses and the last deploy. `render.yaml` describes the same setup for Render's Blueprint page.

## Later changes

- **Code:** push to `main`. The checks run on GitHub, then Render updates the site. Migrations run before the new server starts.
- **Keys or providers:** edit `backend/.env.live` and run the deploy command again.
- **Custom domain:** add it to the website in Render, then set `FRONTEND_URL`, `CORS_ORIGIN` and `VITE_SITE_URL` to it.

## Email sender

Use a sender on your own domain, or a Gmail address. Addresses of a college or company are often refused because that domain blocks outside email services.

## Free plan limits

- The server sleeps after 15 quiet minutes and takes about a minute to wake. `.github/workflows/keep-awake.yml` calls it every ten minutes; GitHub can be late. A paid plan removes the wait.
- Render's free servers can't use SMTP, so email goes through Brevo's web API.
- A server's disk is cleared at each restart. Nothing important is kept there: records and uploads are in the database. Download backups you want to keep.
- On a paid plan, run reminders in their own process: add a worker with `npm run start:worker -w backend` and set `RUN_JOBS_IN=worker` on the server.
