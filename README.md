# Sweety

A personal glucose log built with React, Express and PostgreSQL. Choose a date, add a reading, then switch between daily, month-to-date and previous-month reports. Pencil and trash buttons edit or delete a reading.

![Daily dashboard](screens/daily.png)

[Mobile view](screens/mobile.png) · [Reading validation](screens/validation.png) · [Previous month](screens/monthly.png)

## Local setup

Use Node.js 22.23 or later and npm. From the repository root, run

```sh
npm ci
node -e "const fs=require('fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('SECRET=','SECRET='+crypto.randomUUID()),{flag:'wx'})"
npm run db
```

The command creates a local .env with a random session secret. Keep the database terminal open. The launcher initializes PostgreSQL in data/db on port 55432 with the local demo credentials in .env.example. Wait for the ready message. Alternatively, skip npm run db and set DATABASE_URL to an existing empty PostgreSQL database with permission to create tables. Schema creation runs automatically.

In a second terminal run

```sh
npm run seed
npm run build
npm start
```

Visit [Sweety](http://127.0.0.1:3000). Log in with **maya@example.com** and **SweetyDemo42**, or sign up. Seeding adds 62 days of synthetic readings and skips an existing demo email. Use only in a local demo database.

For frontend development keep the API running and run `npm run dev` in another terminal. Open the Vite URL. Its /api proxy assumes port 3000. Rebuild after client changes before using the Express-served version.

## Tests

Run `npm test` with PostgreSQL running and .env configured. Supertest starts Express internally. Tests cover invalid dates and values, duplicate and full days, private access, updates, deletion, rounding and leap-year boundaries. They create temporary accounts and remove them afterward. Use a development database.

## Notes

- Registration signs you in. Passwords use bcrypt with cost 12. Session cookies reference server-side sessions stored in PostgreSQL.
- Dates use the server's local calendar for future-date validation. The browser and server are assumed to share a time zone. Month to date includes the selected day. Previous month uses the entire preceding calendar month.
- GET /api/readings accepts day (YYYY-MM-DD) and period (daily, mtd or previous). The average weights each reading equally. The four allowed slot IDs and a unique owner/date/slot constraint enforce the daily limit even under concurrent writes.
- This is a local assignment demo. Before using real patient data I would add HTTPS with secure cookies, login throttling, session expiry handling in the UI, backups and a privacy review. I would also add automated browser tests and per-user time zones.
