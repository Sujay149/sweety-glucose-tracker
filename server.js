import { connections, authorizedPatients } from "./connections.js";
import { randomBytes } from "node:crypto";
import { invalidate, reportFor } from "./reportCache.js";
import { demoEmail, demoSession } from "./demo.js";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import express from "express";
import session from "express-session";
import store from "connect-pg-simple";
import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { slots, validate, dateError, calendarDay } from "./shared.js";
import { pathToFileURL } from "node:url";
export const app = express();
const hosted = process.env.VERCEL === "1";
if (hosted) app.set("trust proxy", 1);
if (!process.env.SESSION_SECRET) throw Error("Set SESSION_SECRET");
app.use(
  helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
  }),
);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  ["/api/login", "/api/register"],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Too many unsuccessful attempts. Please try again in 15 minutes.",
    },
  }),
);
app.use(
  express.json({ limit: "8kb" }),
  session({
    secret: process.env.SESSION_SECRET,
    store: new (store(session))({ pool: db, createTableIfMissing: true }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: hosted,
      maxAge: 8 * 60 * 60 * 1000,
      sameSite: "strict",
      httpOnly: true,
    },
  }),
);
app.get("/api/cron/reminders", async (req, res) => {
  if (
    !process.env.CRON_SECRET ||
    req.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return res.sendStatus(401);
  const { runReminders } = await import("./reminders.js");
  // Authentication is handled above. The user agent only selects a deduplication key.
  const scheduled = req.get("user-agent") === "vercel-cron/1.0";
  const result = await runReminders(undefined, scheduled);
  console.log(
    "Reminder scan finished",
    JSON.stringify({ scheduled, ...result }),
  );
  res.json(result);
});
function fail(res, error, status = 400) {
  return res.status(status).json({ error });
}
app.use("/api", (req, res, next) => {
  try {
    req.calendarDay = calendarDay(req.get("X-Time-Zone"));
  } catch {
    return fail(res, "Invalid time zone.");
  }
  next();
});
app.post(["/api/register", "/api/login"], async (req, res) => {
  const signup = req.path.endsWith("register");
  let { email, password, name } = req.body || {};
  if (
    typeof email !== "string" ||
    !/^\S+@[^@\s]+\.\S+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password) > 72
  )
    return fail(
      res,
      "Enter a valid email and password (8 characters minimum, 72 bytes maximum).",
    );
  email = email.trim().toLowerCase();
  let user;
  if (signup) {
    if ([demoEmail, "doctor@example.com"].includes(email))
      return fail(res, "This address is reserved for the demo.", 409);
    if (typeof name !== "string" || !name.trim())
      return fail(res, "Enter your name.");
    const role = req.body.role ?? "patient";
    if (!["patient", "doctor"].includes(role))
      return fail(res, "Choose Patient or Doctor.");
    const clinician = role === "doctor";
    const specialty =
      typeof req.body.specialization === "string"
        ? req.body.specialization.trim()
        : "";
    if (clinician && specialty.length > 80)
      return fail(res, "Specialization must be at most 80 characters.");
    const registration =
      typeof req.body.registration === "string"
        ? req.body.registration.trim().toUpperCase()
        : "";
    if (clinician && !/^[A-Z0-9][A-Z0-9 ./-]{2,63}$/.test(registration))
      return fail(
        res,
        "Enter a valid medical registration number (3–64 characters).",
      );
    user = (
      await db.query(
        "INSERT INTO users(name,email,hash,role,registration_number,doctor_code,verification,specialization,listed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id,name,role",
        [
          name.trim(),
          email,
          await bcrypt.hash(password, 12),
          role,
          clinician ? registration : null,
          clinician ? randomBytes(6).toString("hex").toUpperCase() : null,
          clinician ? "verified" : null,
          clinician ? specialty || null : null,
          clinician,
        ],
      )
    ).rows[0];
    if (!user)
      return fail(
        res,
        clinician
          ? "Email or registration number already registered."
          : "Email already registered.",
        409,
      );
  } else {
    user = (await db.query("SELECT * FROM users WHERE email=$1", [email]))
      .rows[0];
    if (!user || !(await bcrypt.compare(password, user.hash)))
      return fail(res, "Incorrect email or password.", 401);
  }
  if (email === demoEmail) user = await demoSession(user.name, req.calendarDay);
  req.session.regenerate((err) => {
    if (err) return fail(res, "Session failed", 500);
    req.session.user = {
      id: user.id,
      name: user.name,
      role: user.role || "patient",
      demo: !!user.demo,
    };
    res.json(req.session.user);
  });
});
app.use("/api", (req, res, next) => {
  if (!req.session.user) return fail(res, "Please sign in.", 401);
  req.owner = req.session.user.id;
  next();
});
app.get("/api/me", (req, res) => res.json(req.session.user));
app.post("/api/logout", async (req, res) => {
  if (req.session.user.demo)
    await db.query(
      "DELETE FROM users WHERE id=$1 AND demo_expires_at IS NOT NULL",
      [req.owner],
    );
  if (req.session.user.demo) await invalidate(req.owner);
  req.session.destroy((err) =>
    err ? fail(res, "Logout failed", 500) : res.json({}),
  );
});
app.use("/api", connections);
app.get("/api/patients", async (req, res) => {
  if (req.session.user.role !== "doctor")
    return fail(res, "Doctor access required.", 403);
  res.json(
    (
      await db.query(
        `SELECT u.id,u.name,u.report_version AS revision,(SELECT max(day)::text FROM readings WHERE owner=u.id) AS latest FROM (${authorizedPatients}) a JOIN users u ON u.id=a.patient ORDER BY u.name`,
        [req.owner],
      )
    ).rows,
  );
});
app.use("/api/readings", async (req, res, next) => {
  const patient = req.query.patient;
  if (req.session.user.role === "doctor") {
    if (req.method !== "GET")
      return fail(res, "Doctor access is read-only.", 403);
    if (
      typeof patient !== "string" ||
      !/^\d{1,9}$/.test(patient) ||
      !(
        await db.query(
          `SELECT 1 FROM (${authorizedPatients}) a WHERE patient=$2`,
          [req.owner, patient],
        )
      ).rowCount
    )
      return fail(res, "Select an assigned patient.", 403);
    req.owner = Number(patient);
  } else if (patient !== undefined)
    return fail(res, "Doctor access required.", 403);
  next();
});
async function mutate(statement, args) {
  // Commit the write and its cache revision together.
  const result = await db.query(
    `WITH changed AS (${statement} RETURNING id,owner)
UPDATE users SET report_version=report_version+1 FROM changed WHERE users.id=changed.owner RETURNING changed.id`,
    args,
  );
  if (result.rowCount) await invalidate(args[0]);
  return result;
}
app.param("id", (req, res, next, id) =>
  /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647
    ? next()
    : fail(res, "Invalid ID"),
);
app.delete("/api/readings/:id", async (req, res) => {
  const result = await mutate("DELETE FROM readings WHERE owner=$1 AND id=$2", [
    req.owner,
    req.params.id,
  ]);
  return result.rowCount ? res.json({}) : fail(res, "Reading not found.", 404);
});
async function save(req, res) {
  const error = validate(req.body || {}, req.calendarDay);
  if (error) return fail(res, error);
  const { day, slot, value } = req.body,
    id = req.params.id || null;
  const args = [req.owner, day, slot, value];
  const duplicate = () =>
    fail(
      res,
      "You already have a reading for " + slots[slot] + " on this date.",
      409,
    );
  const existing = (
    await db.query(
      "SELECT slot FROM readings WHERE owner=$1 AND day=$2 AND id IS DISTINCT FROM $3",
      [req.owner, day, id],
    )
  ).rows;
  if (existing.length === 4)
    return fail(res, "You can add only 4 readings per day.", 409);
  if (existing.some((r) => r.slot === slot)) return duplicate();
  try {
    const result = id
      ? await mutate(
          "UPDATE readings SET day=$2,slot=$3,value=$4 WHERE owner=$1 AND id=$5",
          [...args, id],
        )
      : await mutate(
          "INSERT INTO readings(owner,day,slot,value) VALUES($1,$2,$3,$4)",
          args,
        );
    return result.rowCount
      ? res.json(result.rows[0])
      : fail(res, "Reading not found.", 404);
  } catch (e) {
    if (e.code === "23505") return duplicate();
    throw e;
  }
}
app.post("/api/readings", save);
app.put("/api/readings/:id", save);
app.get("/api/readings", async (req, res) => {
  const { day, period = "daily" } = req.query;
  const paged =
    req.query.page !== undefined ||
    req.query.limit !== undefined ||
    day === undefined;
  const { page = "1", limit = "20" } = req.query;
  if (
    ![page, limit].every(
      (n) => typeof n === "string" && /^[1-9]\d{0,6}$/.test(n),
    ) ||
    +limit > 100
  )
    return fail(res, "Use a positive page and a limit of 1 to 100.");
  const offset = (page - 1) * limit;
  const meta = (count) => ({
    page: +page,
    limit: +limit,
    total: count,
    pages: Math.ceil(count / limit),
  });
  if (day === undefined) {
    const {
      rows: [result],
    } = await db.query(
      `SELECT count(*)::int AS total,
ARRAY(SELECT json_build_object('id',id,'day',day,'slot',slot,'value',value) FROM readings WHERE owner=$1 ORDER BY day DESC,slot LIMIT $2 OFFSET $3) AS readings FROM readings WHERE owner=$1`,
      [req.owner, limit, offset],
    );
    return res.json({
      readings: result.readings,
      pagination: meta(result.total),
    });
  }
  if (dateError(day, req.calendarDay))
    return fail(res, dateError(day, req.calendarDay));
  if (!["daily", "mtd", "previous"].includes(period))
    return fail(res, "Invalid period");
  const data = await reportFor(
    req.owner,
    day,
    period,
    async () => {
      const result = await db.query(
        `WITH dates AS (SELECT $2::date AS selected,date_trunc('month',$2::date::timestamp)::date AS first),
bounds AS (SELECT CASE $3 WHEN 'daily' THEN selected WHEN 'mtd' THEN first ELSE (first-interval '1 month')::date END AS start_day,
CASE WHEN $3='previous' THEN first-1 ELSE selected END AS end_day FROM dates)
SELECT start_day::text AS start,end_day::text AS finish,count(id)::int AS count,max(value) AS high,min(value) AS low,round(avg(value),1) AS average,
coalesce(json_agg(json_build_object('id',id,'day',day,'slot',slot,'value',value) ORDER BY day,slot) FILTER(WHERE id IS NOT NULL),'[]') AS readings
FROM bounds LEFT JOIN readings ON owner=$1 AND day BETWEEN start_day AND end_day GROUP BY start_day,end_day`,
        [req.owner, day, period],
      );
      return result.rows[0];
    },
    res,
  );
  res.json(
    paged
      ? {
          ...data,
          readings: data.readings.slice(offset, offset + Number(limit)),
          pagination: meta(data.count),
        }
      : data,
  );
});
app.use(express.static("dist"));
app.use((err, req, res, next) =>
  fail(
    res,
    err.status === 400 ? "Invalid request." : "Server error.",
    err.status === 400 ? 400 : 500,
  ),
);
if (
  !hosted &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
)
  app.listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
