# Sweety

A personal glucose journal for recording up to four readings a day and reviewing daily and monthly patterns.

**[Open the live demo](https://sweety-glucose-tracker-nine.vercel.app)** · [Daily report](screens/daily-report.png) · [Monthly report](screens/monthly.png) · [Mobile History](screens/history-mobile.png)

Choose **Fill demo details**, then **Log in**. The public sample credentials are `maya@example.com` and `SweetyDemo42`. Use synthetic data only.

Each demo login opens a separate 62-day sample journal with three readings today. Add an after-dinner reading, open Reports to check the updated average, then edit or delete it in History. Refreshing keeps the current session. Logging out discards its changes. Regular accounts keep their readings across logins.

![Sweety overview](screens/daily.png)

## Assignment checklist

- [x] Register and log in with bcrypt password hashing and PostgreSQL sessions.
- [x] Add, view, edit and delete readings scoped to the signed-in user.
- [x] Require an integer from 40 through 600 mg/dL and reject future dates, duplicate slots and a fifth reading.
- [x] Display highest, lowest, average to one decimal and count, plus an empty state. Daily reports list individual slots and values.
- [x] Include a seed script, example environment, tests and screenshots.
- [x] Bonus features include an interactive monthly line chart and React Testing Library form tests.

## Run locally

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

## Tests

| Command | Coverage |
| --- | --- |
| `npm test` | Both suites |
| `npm run test:api` | Node test runner and Supertest, including ownership, CRUD, limits, leap years, time zones, demo isolation, chart data and CSV |
| `npm run test:ui` | Vitest, jsdom and React Testing Library for form validation, submission, duplicates, editing and daily report rows |
| `npm run build` | Production frontend bundle |

API tests need the local database running and `.env` configured. They start Express internally and clean up their test accounts. Use a development database. UI tests run without PostgreSQL.

## Architecture

| Layer | Technology | Entry points |
| --- | --- | --- |
| Interface | React, Vite, CSS and SVG | `main.jsx`, `Auth.jsx`, `Overview.jsx`, `HistoryPage.jsx`, `ReportView.jsx`, `ReadingDialogs.jsx` |
| Navigation and requests | Hash routes and Fetch | `pages.jsx`, `client.js` |
| API | Node.js, Express, bcryptjs and express-session | `server.js`, `shared.js` |
| Storage | PostgreSQL, pg and connect-pg-simple | `db.js`, `seed.js`, `demo.js` |
| Hosting | Vercel and Neon PostgreSQL | `api/index.js`, `vercel.json` |

Vercel serves the Vite build and routes API requests to Express. Production uses a pooled Neon `DATABASE_URL` and a private `SESSION_SECRET`. Local and hosted databases are independent.

```mermaid
erDiagram
    users ||--o{ readings : owns
    users {
        int id PK
        text name
        text email UK
        text hash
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
