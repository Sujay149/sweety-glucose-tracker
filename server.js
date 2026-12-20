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
    if (email === demoEmail)
      return fail(res, "This address is reserved for the demo.", 409);
    if (typeof name !== "string" || !name.trim())
      return fail(res, "Enter your name.");
    user = (
      await db.query(
        "INSERT INTO users(name,email,hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,name",
        [name.trim(), email, await bcrypt.hash(password, 12)],
      )
    ).rows[0];
    if (!user) return fail(res, "Email already registered.", 409);
  } else {
    user = (await db.query("SELECT * FROM users WHERE email=$1", [email]))
      .rows[0];
    if (!user || !(await bcrypt.compare(password, user.hash)))
      return fail(res, "Incorrect email or password.", 401);
  }
  if (email === demoEmail) user = await demoSession(user.name, req.calendarDay);
  req.session.regenerate((err) => {
    if (err) return fail(res, "Session failed", 500);
    req.session.user = { id: user.id, name: user.name, demo: !!user.demo };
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
  req.session.destroy((err) =>
    err ? fail(res, "Logout failed", 500) : res.json({}),
  );
});
app.param("id", (req, res, next, id) =>
  /^[1-9]\d*$/.test(id) && Number(id) <= 2147483647
    ? next()
    : fail(res, "Invalid ID"),
);
app.delete("/api/readings/:id", async (req, res) => {
  const result = await db.query(
    "DELETE FROM readings WHERE owner=$1 AND id=$2",
    [req.owner, req.params.id],
  );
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
      ? await db.query(
          "UPDATE readings SET day=$2,slot=$3,value=$4 WHERE owner=$1 AND id=$5 RETURNING id",
          [...args, id],
        )
      : await db.query(
          "INSERT INTO readings(owner,day,slot,value) VALUES($1,$2,$3,$4) RETURNING id",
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
  if (dateError(day, req.calendarDay))
    return fail(res, dateError(day, req.calendarDay));
  if (!["daily", "mtd", "previous"].includes(period))
    return fail(res, "Invalid period");
  const result = await db.query(
    `WITH dates AS (SELECT $2::date AS selected,date_trunc('month',$2::date::timestamp)::date AS first),
bounds AS (SELECT CASE $3 WHEN 'daily' THEN selected WHEN 'mtd' THEN first ELSE (first-interval '1 month')::date END AS start_day,
CASE WHEN $3='previous' THEN first-1 ELSE selected END AS end_day FROM dates)
SELECT start_day::text AS start,end_day::text AS finish,count(id)::int AS count,max(value) AS high,min(value) AS low,round(avg(value),1) AS average,
coalesce(json_agg(json_build_object('id',id,'day',day,'slot',slot,'value',value) ORDER BY day,slot) FILTER(WHERE id IS NOT NULL),'[]') AS readings
FROM bounds LEFT JOIN readings ON owner=$1 AND day BETWEEN start_day AND end_day GROUP BY start_day,end_day`,
    [req.owner, day, period],
  );
  res.json(result.rows[0]);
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
  app.listen(process.env.PORT || 3000, "127.0.0.1");
