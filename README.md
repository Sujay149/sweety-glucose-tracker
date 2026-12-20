# Sweety

**[Open the live assignment demo](https://sweety-glucose-tracker-nine.vercel.app)**

Sign in with `maya@example.com` and `SweetyDemo42`. This is a shared demo. Anyone with these credentials can view, change or delete the demo readings. Use synthetic data only.

A personal glucose log built with React, Express and PostgreSQL. Choose a date from the calendar or scrollable month strip, add a reading, then switch between daily, month-to-date and previous-month reports. Pencil and trash buttons edit or delete a reading.

[Login](screens/login.png) · [Signup](screens/signup.png) · [Mobile login](screens/login-mobile.png) · [Mobile signup](screens/signup-mobile.png)

[Add reading](screens/add-reading.png) · [Edit reading](screens/edit-reading.png) · [Mobile add](screens/add-mobile.png) · [Mobile edit](screens/edit-mobile.png)

[Delete confirmation](screens/delete-reading.png) · [Mobile delete confirmation](screens/delete-mobile.png)

## Explore the journal

The editor opens as a centered dialog on desktop and a bottom sheet on phones. Enter a glucose value, use the plus and minus controls for single-unit changes, and select the date and time slot. Cancel or press Escape to discard changes.

Use the top navigation on desktop or the floating bottom bar on mobile. Overview, History and Reports have separate URLs (#/overview, #/history and #/reports). The date and period travel with you across pages and survive a refresh. The blue plus opens the editor. On larger screens, the summary and chart sit side by side. The semicircle shows the percentage of available reading slots filled in the selected period. The colored bars beside the average are decorative.

- Choose Month to date or Previous month to review the full reporting period. Daily view pairs the selected day's log with the trend from the first of that month through that day.
- Filter the chart by slot or inspect daily averages. Missing days break the line. Each chart point averages that day's recorded values, while the report average uses every reading across the period.
- Hover or focus a point for its value. Select a day to open its daily log. In History, search the selected period by date, slot or value. The filter button opens slot, sort and glucose range controls. Search and filters affect the log only. The four summary cards show the selected day (the last day for monthly periods). Tap a card to add or edit its reading, or pick a day from the strip to open its daily log.
- Reports places the average on a semicircle spanning the recorded minimum and maximum. Its colors indicate position within that range, not clinical thresholds. Equal readings center the marker. Select a bar for details or use the arrows to move through seven-day groups in a monthly report. The time-slot chart covers the entire selected period.
- Export CSV downloads every recorded value in the selected report, regardless of the chart filter. Use the printer button to print or save as PDF. These files contain private data.
- Undo is available for 10 seconds after deletion. It restores the reading with a new ID if the slot is still free.

[Mobile report](screens/reports-mobile.png)

![Monthly report](screens/monthly.png)

![Daily dashboard](screens/daily.png)

[History](screens/history.png) · [Mobile history](screens/history-mobile.png) · [Mobile view](screens/mobile.png) · [Reading validation](screens/validation.png) · [Previous month](screens/monthly.png)

## Hosting

The live site uses Vercel for the React frontend and Express API, and Neon PostgreSQL for persistent storage. The deployment uses the pooled DATABASE_URL from the Neon integration and a private SESSION_SECRET in Vercel. Production sessions use secure cookies. Local development uses a separate database by default.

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

Run `npm test` with PostgreSQL running and .env configured. Supertest starts Express internally. Tests cover invalid dates and values, duplicate and full days, private access, updates, deletion, rounding leap-year boundaries, missing chart dates, slot filters, CSV output, private response caching and throttling. They create temporary accounts and remove them afterward. Use a development database.

## Safeguards

Helmet sets browser security headers. API responses use no-store. Sessions have an eight-hour cookie lifetime and an expired session returns the user to login on the next protected request. The API limits unsuccessful login and signup attempts to 12 per IP per 15 minutes in memory.

## Notes

- Registration signs you in. Passwords use bcrypt with cost 12. Session cookies reference server-side sessions stored in PostgreSQL.
- Dates use the server's local calendar for future-date validation. The browser and server are assumed to share a time zone. Month to date includes the selected day. Previous month uses the entire preceding calendar month.
- GET /api/readings accepts day (YYYY-MM-DD) and period (daily, mtd or previous). The average weights each reading equally. The four allowed slot IDs and a unique owner/date/slot constraint enforce the daily limit even under concurrent writes.
- This is an assignment demo. Before using real patient data I would add a shared rate-limit store across servers, backups and a privacy review. I would also add automated browser tests and per-user time zones.
