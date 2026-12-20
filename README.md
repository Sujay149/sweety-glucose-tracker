# Sweety

A personal glucose journal for recording up to four readings a day and reviewing daily and monthly patterns.

**[Open the live demo](https://sweety-glucose-tracker-nine.vercel.app)** · [Daily report](screens/daily-report.png) · [Monthly report](screens/monthly.png) · [Mobile History](screens/history-mobile.png)

Choose **Fill demo details**, then **Log in**. The public sample credentials are `maya@example.com` and `SweetyDemo42`. Use synthetic data only.

Each demo login opens a separate 62-day sample journal with three readings today. Add an after-dinner reading, open Reports to check the updated average, then edit or delete it in History. Refreshing keeps the current session. Logging out discards its changes. Regular accounts keep their readings across logins.

![Sweety overview](screens/daily.png)

For the read-only clinician view, choose **Doctor demo** on the login screen. The credentials fill automatically. Use **Fill demo details** to restore them if needed, then select **Log in**. The sample login is `doctor@example.com` with password `SweetyDoctor42`. Switch between the two assigned synthetic patients, choose a date and compare their daily or monthly reports. The public demo doctor can only read seeded sample accounts and has no shareable code.

## Doctor signup and patient consent

**New patients start with no doctor.** They can use the journal without sharing it.

1. Choose Sign up → Doctor and enter a name, email, password, specialization and medical registration number. The new account receives a random 12-character code. The account activates immediately without admin approval.
2. Credentials are self-reported. Sweety does not verify identity or licensing. Confirm the doctor independently before sharing. Use synthetic data for this assignment. The internal status `verified` means account active only.
3. New doctors appear automatically in **Find a doctor**. They can hide their profile in practice settings. Profiles without a specialization still appear in name searches. Patients open **My doctor**, search by name or specialization, review the clinic, bio and registration number, then select **Send request**. The directory hides email addresses and codes. Unlisted doctors can still share their code privately for **Find by code**. Either request shares only the patient's name until acceptance. The patient demo previews fictional profiles and cannot send requests.
4. The doctor accepts or declines the pending request. Acceptance grants read-only access to past and future reports for that patient. The doctor can search assigned patients by name.
5. The patient can cancel a pending request, clear a declined request or disconnect at any time. Only one connection is allowed. Disconnecting blocks subsequent API reads immediately. The doctor dashboard checks assignments and report revisions on focus and every 15 seconds while visible. It reloads the selected report after a journal change. Previously seen data cannot be recalled.

[Search](screens/directory.png) · [Profile](screens/profile.png) · [Doctor signup](screens/signup-doctor.png) · [Requests](screens/requests.png) · [Connected patient](screens/connected.png)

### Optional operator controls

Existing pending applications retain their status. Approve and reject apply only to those legacy accounts.

Run these commands only as the database operator. Replace CODE with the doctor code. Use synthetic accounts for evaluation. Public demo logins cannot perform reviews.

| Action | Local database | Linked Vercel production database |
| --- | --- | --- |
| List applications | `npm run doctors -- list` | `npm run doctors:live -- list` |
| Approve after review | `npm run doctors -- approve CODE` | `npm run doctors:live -- approve CODE` |
| Reject pending application | `npm run doctors -- reject CODE` | `npm run doctors:live -- reject CODE` |
| Suspend active doctor | `npm run doctors -- suspend CODE` | `npm run doctors:live -- suspend CODE` |

The live commands require the Vercel CLI authenticated and linked to the correct project. Set `DATABASE_URL_UNPOOLED` in Vercel production to the direct Neon connection URL for these commands. Leave it blank for local development. In Docker use `docker compose exec app node reviewDoctor.js list` or replace list with the action and code. Do not publish review output.

## Assignment checklist

- [x] Register and log in with bcrypt password hashing and PostgreSQL sessions.
- [x] Add, view, edit and delete readings scoped to the signed-in user.
- [x] Require an integer from 40 through 600 mg/dL and reject future dates, duplicate slots and a fifth reading.
- [x] Display highest, lowest, average to one decimal and count, plus an empty state. Daily reports list individual slots and values.
- [x] Include a seed script, example environment, tests and screenshots.
### All seven bonus tasks

| Feature | How to verify |
| --- | --- |
| Pagination | In History choose Previous month and use the page arrows. GET /api/readings?page=1&limit=20 supports independent server-side pagination. |
| Monthly line chart | In Overview choose Previous month and filter by time slot. |
| Docker Compose | Start the stack using the command below. |
| React Testing Library | Run `npm run test:ui`. |
| Redis | Repeat a dated report request and look for X-Report-Cache HIT. Changing a reading invalidates all report periods for that owner. |
| BullMQ | Run the reminder worker below and inspect the logs. No emails or texts are sent. |
| Doctor role | [Doctor view](screens/doctor.png) · [Mobile doctor view](screens/doctor-mobile.png) |

## Run with Docker

From the repository root with Docker Compose available, run

```sh
docker compose up --build -d
docker compose ps
docker compose exec app npm run reminders
docker compose logs worker
```

Open [Sweety on port 3001](http://127.0.0.1:3001). The app initializes and seeds PostgreSQL. Redis and PostgreSQL are only accessible on the Compose network. The worker runs daily at 15:00 UTC (20:30 India time). Stop with `docker compose down`. The named database volume survives restarts. The default secrets are for local development only.

## Run locally without Docker

Use Node.js 22.23 or a compatible newer LTS release, npm and Git. The hosted demo needs no local setup.

```sh
git clone https://github.com/Sujay149/sweety-glucose-tracker.git
cd sweety-glucose-tracker
npm ci
node -e "const fs=require('fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('SECRET=','SECRET='+crypto.randomUUID()),{flag:'wx'})"
npm run db
```

The setup command creates a local `.env` with a random session secret. If you already have one, retain it and check its values against [.env.example](.env.example). Leave PostgreSQL running in the first terminal. The launcher stores data in `data/db` on port 55432. Alternatively, skip `npm run db` and set `DATABASE_URL` to a separate PostgreSQL database with permission to create tables. Schema setup runs automatically.

In a second terminal, from the repository root, run

```sh
npm run seed
npm run build
npm start
```

Open [localhost on port 3000](http://127.0.0.1:3000). The seed creates the demo login and sample rows once. Repeating it skips the existing email. For hot reload, keep Express running and run `npm run dev` in another terminal. Open the Vite URL. The development proxy assumes the API uses port 3000. Rebuild after UI changes before using the Express-served version.

For optional caching and background jobs outside Docker, set REDIS_URL to a dedicated Redis connection string. Leave it blank to use PostgreSQL alone. Run `npm run reminders` for one scan or `node worker.js --daily` for scheduling. HOST is the local listening interface. CRON_SECRET is only needed for the hosted scheduler endpoint.

## Tests

| Command | Coverage |
| --- | --- |
| `npm test` | Both suites |
| `npm run test:api` | Node test runner and Supertest, including doctor assignment checks, pagination, ownership, CRUD, limits, leap years, time zones, demo isolation, chart data and CSV |
| `npm run test:ui` | Vitest, jsdom and React Testing Library for form validation, submission, duplicates, editing and daily report rows |
| `npm run build` | Production frontend bundle |

API tests need the local database running and `.env` configured. They start Express internally and clean up their test accounts. Use a development database. UI tests run without PostgreSQL.

The Redis integration assertion runs when REDIS_URL is configured. Use a dedicated test database and Redis instance to avoid mixing cached reports across environments.

## Architecture

| Layer | Technology | Entry points |
| --- | --- | --- |
| Interface | React, Vite, CSS and SVG | `main.jsx`, `Auth.jsx`, `Overview.jsx`, `HistoryPage.jsx`, `ReportView.jsx`, `ReadingDialogs.jsx` |
| Navigation and requests | Hash routes and Fetch | `pages.jsx`, `client.js` |
| API | Node.js, Express, bcryptjs and express-session | `server.js`, `shared.js` |
| Storage | PostgreSQL, pg and connect-pg-simple | `db.js`, `seed.js`, `demo.js` |
| Cache and jobs | Redis, ioredis and BullMQ | `reportCache.js`, `reminders.js`, `worker.js` |
| Hosting | Vercel and Neon PostgreSQL | `api/index.js`, `vercel.json` |

Vercel serves the Vite build and routes API requests to Express. Production uses a pooled Neon `DATABASE_URL` and a private `SESSION_SECRET`. Local and hosted databases are independent. Production also uses REDIS_URL and CRON_SECRET. Vercel Cron targets 10:12 UTC daily (15:42 IST). The Hobby plan does not guarantee the exact minute. The local Docker worker runs independently at 15:00 UTC. Look for `Reminder scan finished` with `scheduled: true` in production logs and a completed `scheduled-YYYY-MM-DD` job in Redis. Manual checks use a separate `daily-YYYY-MM-DD` key so they cannot suppress the scheduled scan. Completed jobs are retained for seven runs to avoid duplicate reminders. The reminder scan skips seeded accounts and temporary demo journals. Logs include internal patient IDs and unfilled slot counts only. The schedule uses India time for all patients.

Cached reports use a five-minute expiry on each patient's hash. A write advances the PostgreSQL report revision atomically and deletes the Redis key. The revision prevents stale entries from being reused if deletion fails. Cache errors fall back to PostgreSQL. Doctor assignment checks run before cache lookup.

```mermaid
erDiagram
    users ||--o{ readings : owns
    users ||--o{ doctor_links : clinician
    users ||--o| doctor_links : patient
    doctor_links {
        int id PK
        int doctor FK
        int patient FK,UK
        text status
    }
    users ||--o{ assignments : doctor
    users ||--o{ assignments : patient
    assignments {
        int doctor PK,FK
        int patient PK,FK
    }
    users {
        int id PK
        text name
        text email UK
        text hash
        text role
        text registration_number
        text doctor_code UK
        text verification
        text specialization
        text clinic
        text bio
        boolean listed
        bigint report_version
        timestamptz demo_expires_at
    }
    readings {
        int id PK
        int owner FK
        date day
        smallint slot
        smallint value
    }
    session {
        varchar sid PK
        json sess
        timestamp expire
    }
```

The session JSON holds the authenticated user ID. PostgreSQL restricts slot IDs to 0–3 and enforces uniqueness across owner, day and slot, including simultaneous writes. Deleting a temporary demo owner also removes its readings.

## API

Send JSON and retain the session cookie after registration or login. Protected routes derive the owner from the session. The browser sends its IANA time zone in `X-Time-Zone`. Direct API requests default to UTC.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/register` | Create an account with name, email and password and sign in |
| POST | `/api/login` | Sign in with email and password |
| GET | `/api/me` | Return the signed-in user |
| POST | `/api/logout` | End the session |
| GET | `/api/readings?day=2026-10-15&period=daily` | Return bounds, statistics and readings |
| POST | `/api/readings` | Add a reading |
| PUT | `/api/readings/:id` | Replace the day, slot and value |
| DELETE | `/api/readings/:id` | Delete an owned reading |

Doctors use GET /api/patients to list assignments, then add `patient=<id>` to GET /api/readings. Doctor writes and unassigned reads return 403. The assignments table is reserved for the two seeded examples. Personal connections use doctor_links and are checked before every report lookup.

Registration accepts role patient (default) or doctor, with registration required for doctors. Patients look up an active code with POST /api/lookup, or browse GET /api/doctors?q=&specialization=&page=1 (12 results per page). Submit either code or doctorId with consent=true to POST /api/connection and check GET /api/connection. DELETE /api/connection/:id cancels or revokes the link. Active doctors update specialization, clinic, bio and listed with PUT /api/practice. Doctors use GET /api/practice and POST /api/requests/:id with decision accepted or declined.

GET /api/readings without a day returns newest days first. Page defaults to 1 and limit to 20 (maximum 100). The response includes readings and pagination with page, limit, total and pages. For a dated report, pagination is optional and summary statistics always cover the full range. The UI filters the entire selected period before displaying pages of 20.

Example request body for adding or editing a reading

```json
{ "day": "2026-10-15", "slot": 2, "value": 118 }
```

Slot IDs are 0 for morning fasting, 1 after breakfast, 2 after lunch and 3 after dinner. Validation errors return 400, missing authentication 401, unavailable records 404 and occupied slots or full days 409.

| Period | Range for 15 October 2026 |
| --- | --- |
| `daily` | 15 October |
| `mtd` | 1–15 October inclusive |
| `previous` | 1–30 September |

## Screenshots

| Feature | Desktop | Mobile |
| --- | --- | --- |
| Login | [Login](screens/login.png) | [Login](screens/login-mobile.png) |
| Signup | [Signup](screens/signup.png) | [Signup](screens/signup-mobile.png) |
| Overview | [Dashboard](screens/daily.png) | [Dashboard](screens/mobile.png) |
| History | [Search and filters](screens/history.png) | [Daily summary](screens/history-mobile.png) |
| Reports | [Daily](screens/daily-report.png) · [Monthly](screens/monthly.png) | [Monthly](screens/reports-mobile.png) |
| Add | [Form](screens/add-reading.png) · [Validation](screens/validation.png) | [Form](screens/add-mobile.png) |
| Edit | [Form](screens/edit-reading.png) | [Form](screens/edit-mobile.png) |
| Delete | [Confirmation](screens/delete-reading.png) | [Confirmation](screens/delete-mobile.png) |

## Notes

- The server uses its own clock in the visitor's time zone to check future dates. Stored dates remain calendar dates when the visitor travels.
- Report averages weight every recorded value equally. The Overview line chart plots daily averages or a selected slot, leaving gaps for missing days. The Reports gauge spans observed values and does not classify medical risk.
- History filters affect the log. CSV includes all readings for the selected period. Deletion can be undone for 10 seconds if the slot is still available.
- Demo sessions use temporary owners. Logout removes them immediately. Abandoned demo journals expire after nine hours and are cleaned up on a later demo login.
- Passwords use bcrypt cost 12. Session cookies last eight hours and use HttpOnly, SameSite Strict and Secure on Vercel. Failed authentication attempts are limited in memory per server instance.
- With more time I would add shared rate limiting across instances, automated browser checks in CI and backup recovery tests. This assignment is for synthetic data and would need a privacy and security review before real patient use.
