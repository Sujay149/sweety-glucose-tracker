import test, { after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "./server.js";
import { db } from "./db.js";
import { validate } from "./shared.js";
const day = "2024-02-29";
test("reject invalid inputs", () => {
  for (const value of [undefined, 39, 600.5, 60.2, 601, "42"])
    assert.ok(validate({ day, value, slot: 0 }));
  for (const invalid of ["2023-02-29", "9999-01-01"])
    assert.ok(validate({ day: invalid, value: 80, slot: 0 }));
});
test("private log and calendar reports", async (t) => {
  const a = request.agent(app),
    b = request.agent(app);

  for (const agent of [a, b]) {
    const email = crypto.randomUUID() + "@example.com";
    await agent
      .post("/api/register")
      .send({ email, name: "Test", password: "example42" })
      .expect(200);
    t.after(() => db.query("DELETE FROM users WHERE email=$1", [email]));
  }
  const path = "/api/readings";
  const entry = { day, slot: 0, value: 40 };
  const {
    body: { id },
  } = await a.post(path).send(entry).expect(200);
  await a.post(path).send(entry).expect(409);
  for (const slot of [1, 2, 3])
    await a
      .post(path)
      .send({ ...entry, slot, value: slot === 3 ? 600 : 100 })
      .expect(200);
  assert.match(
    (await a.post(path).send(entry).expect(409)).body.error,
    /only 4/,
  );
  await b
    .put(path + "/" + id)
    .send(entry)
    .expect(404);
  await b.delete(path + "/" + id).expect(404);
  assert.equal((await b.get(path + "?day=" + day)).body.count, 0);
  await a
    .put(path + "/" + id)
    .send({ ...entry, value: 42 })
    .expect(200);
  const r = (await a.get(path + "?day=2024-03-10&period=previous").expect(200))
    .body;
  assert.deepEqual(
    [r.start, r.finish, r.count, r.low, r.high, r.average],
    ["2024-02-01", day, 4, 42, 600, "210.5"],
  );
  assert.equal(
    (await a.get(path + "?day=2024-02-28&period=mtd")).body.count,
    0,
  );
  await a.delete(path + "/" + id).expect(200);
});
import { closeCache } from "./reportCache.js";
after(() => {
  closeCache();
  return db.end();
});
import { series, csv } from "./trend.js";
const sample = {
  start: "2024-02-27",
  finish: "2024-02-29",
  readings: [
    { day: "2024-02-27", slot: 0, value: 81 },
    { day: "2024-02-27", slot: 1, value: 110 },
    { day: "2024-02-29", slot: 0, value: 121 },
  ],
};
test("daily averages preserve missing dates and leap days", () => {
  assert.deepEqual(
    series(sample).map((d) => d.value),
    [95.5, null, 121],
  );
  assert.deepEqual(
    series(sample, "0").map((d) => d.value),
    [81, null, 121],
  );
  assert.deepEqual(
    series(sample, "1").map((d) => d.value),
    [110, null, null],
  );
});
test("export contains only dates, slot labels and glucose values", () => {
  const rows = csv(sample, ["Fasting", "Breakfast"]).split("\r\n");
  assert.equal(rows.length, 4);
  assert.equal(rows[1], "2024-02-27,Fasting,81");
});
test("private responses cannot be cached and anonymous requests are rejected", async () => {
  await request(app)
    .get("/api/readings")
    .expect("Cache-Control", "no-store")
    .expect(401);
});
test("throttle consecutive rejected logins", async () => {
  for (let i = 0; i < 12; i++)
    await request(app).post("/api/login").send({}).expect(400);
  await request(app).post("/api/login").send({}).expect(429);
});
import { calendarDay, dateError } from "./shared.js";
import { demoSession } from "./demo.js";
test("midnight follows the selected IANA zone, including year rollover", () => {
  const now = new Date("2025-12-31T18:30:00Z");
  assert.equal(calendarDay("Asia/Kolkata", now), "2026-01-01");
  assert.equal(calendarDay("America/New_York", now), "2025-12-31");
  assert.equal(
    dateError("2026-01-01", calendarDay("Asia/Kolkata", now)),
    undefined,
  );
  assert.match(dateError("2026-01-01", calendarDay("UTC", now)), /future/);
});
test("demo journals have separate owners, full prior months and an open dinner slot", async (t) => {
  const ids = [];
  t.after(() =>
    db.query(
      "DELETE FROM users WHERE id=ANY($1) AND demo_expires_at IS NOT NULL",
      [ids],
    ),
  );
  for (let i = 0; i < 2; i++)
    ids.push((await demoSession("Test demo", "2025-01-31")).id);
  assert.notEqual(ids[0], ids[1]);
  const { rows } = await db.query(
    "SELECT slot FROM readings WHERE owner=$1 AND day='2025-01-31' ORDER BY slot",
    [ids[0]],
  );
  assert.deepEqual(
    rows.map((r) => r.slot),
    [0, 1, 2],
  );
  assert.equal(
    (
      await db.query(
        "SELECT id FROM readings WHERE owner=$1 AND day<'2025-01-01'",
        [ids[1]],
      )
    ).rowCount,
    124,
  );
});
