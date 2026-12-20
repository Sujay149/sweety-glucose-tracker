import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { db } from "./db.js";
import { app } from "./server.js";
import { reminderJobId } from "./reminders.js";
import { closeCache } from "./reportCache.js";
after(async () => {
  closeCache();
  await db.end();
});
async function account(t, role = "patient") {
  const agent = request.agent(app);
  const details = {
    email: crypto.randomUUID() + "@example.com",
    name: "Test",
    password: "sample-123",
  };
  const {
    body: { id },
  } = await agent
    .post("/api/register")
    .send({
      ...details,
      role,
      registration: "TEST-" + crypto.randomUUID(),
      verification: "pending",
    })
    .expect(200);
  t.after(async () => {
    await agent.post("/api/logout");
    await db.query("DELETE FROM users WHERE id=$1", [id]);
  });
  return { agent, id, details };
}
const day = "2024-03-01";
const path = "/api/readings";
test("paginated rows preserve complete statistics and invalidate reports on writes", async (t) => {
  const { agent } = await account(t);
  const report = path + "?day=" + day;
  for (let slot = 0; slot < 3; slot++)
    await agent
      .post(path)
      .send({ day, slot, value: 90 + slot })
      .expect(200);
  const { body } = await agent.get(path + "?page=2&limit=2").expect(200);
  assert.equal(body.readings[0].slot, 2);
  assert.deepEqual(body.pagination, { page: 2, limit: 2, total: 3, pages: 2 });
  await agent.get(path + "?limit=101").expect(400);
  await agent.get(path + "?page=-1").expect(400);
  const page = await agent.get(report + "&page=1&limit=1").expect(200);
  assert.equal(page.body.count, 3);
  assert.equal(page.body.readings.length, 1);
  const second = await agent.get(report);
  if (process.env.REDIS_URL)
    assert.equal(second.headers["x-report-cache"], "HIT");
  const url = path + "/" + body.readings[0].id;
  await agent.put(url).send({ day, slot: 2, value: 122 }).expect(200);
  assert.equal((await agent.get(report)).body.high, 122);
  await agent.delete(url).expect(200);
  assert.equal((await agent.get(report)).body.count, 2);
  await agent.post(path).send({ day, slot: 2, value: 133 });
  assert.equal((await agent.get(report)).body.high, 133);
});
test("auto-approved doctor access requires patient consent and acceptance and ends on disconnect", async (t) => {
  const patient = await account(t),
    doctor = await account(t, "doctor"),
    other = await account(t, "doctor");
  const a = patient.agent,
    b = doctor.agent,
    c = other.agent;
  const url = path + "?day=" + day + "&patient=" + patient.id;
  assert.equal((await a.get("/api/connection")).body.link, null);
  await a.get("/api/patients").expect(403);
  await b.get(url).expect(403);
  const { code, verification } = (await b.get("/api/practice").expect(200))
    .body;
  assert.equal(verification, "verified");
  assert.match(code, /^[A-F0-9]{12}$/);
  await a.post("/api/lookup").send({ code }).expect(200);
  await a.post("/api/connection").send({ code }).expect(400);
  const send = async () =>
    (await a.post("/api/connection").send({ code, consent: true }).expect(201))
      .body.id;
  const cancelled = await send();
  await a.delete("/api/connection/" + cancelled).expect(200);
  await b
    .post("/api/requests/" + cancelled)
    .send({ decision: "accepted" })
    .expect(409);
  const rejected = await send();
  await b
    .post("/api/requests/" + rejected)
    .send({ decision: "declined" })
    .expect(200);
  assert.equal((await a.get("/api/connection")).body.link.status, "declined");
  await b.get(url).expect(403);
  await a.delete("/api/connection/" + rejected).expect(200);
  const id = await send();
  await a.post("/api/connection").send({ code, consent: true }).expect(409);
  await b.get(url).expect(403);
  await c
    .post("/api/requests/" + id)
    .send({ decision: "accepted" })
    .expect(409);
  await b
    .post("/api/requests/" + id)
    .send({ decision: "accepted" })
    .expect(200);
  const assignments = async () =>
    (await b.get("/api/patients").expect(200)).body;
  const [before] = await assignments();
  const reading = (await a.post(path).send({ day, slot: 0, value: 95 })).body
    .id;
  assert.equal((await b.get(url).expect(200)).body.high, 95);
  const [after] = await assignments();
  assert.equal(after.id, patient.id);
  assert.notEqual(after.revision, before.revision);
  await a
    .put(path + "/" + reading)
    .send({ day, slot: 0, value: 113 })
    .expect(200);
  assert.notEqual((await assignments())[0].revision, after.revision);
  assert.equal((await b.get(url).expect(200)).body.high, 113);
  await c.get(url).expect(403);
  for (const method of ["post", "put", "delete"])
    await b[method](path + (method === "post" ? "" : "/" + reading))
      .send({ day, slot: 1, value: 88 })
      .expect(403);
  await db.query("UPDATE users SET verification='rejected' WHERE id=$1", [
    doctor.id,
  ]);
  await b.get(url).expect(403);
  await db.query("UPDATE users SET verification='verified' WHERE id=$1", [
    doctor.id,
  ]);
  await a.delete("/api/connection/" + id).expect(200);
  await b.get(url).expect(403);
  assert.deepEqual((await b.get("/api/patients")).body, []);
});
test("doctor signup requires registration and blocks arbitrary roles", async () => {
  for (const role of ["doctor", "admin"])
    await request(app)
      .post("/api/register")
      .send({
        name: "Test",
        email: crypto.randomUUID() + "@example.com",
        password: "testing123",
        role,
      })
      .expect(400);
});
test("manual reminder checks cannot suppress the scheduled scan", () => {
  assert.notEqual(reminderJobId(day, false), reminderJobId(day, true));
  assert.equal(reminderJobId(day, true), "scheduled-" + day);
});
test("reminder endpoint requires the scheduler credential", async () => {
  await request(app).get("/api/cron/reminders").expect(401);
});
test("directory lists active doctors by default, protects private fields and supports direct requests", async (t) => {
  const { agent: p } = await account(t);
  const { agent: d, id } = await account(t, "doctor");
  const specialization = "Endocrinology " + id;
  const profile = {
    specialization,
    listed: true,
    clinic: "Sample",
    bio: "Test doctor",
  };
  const search = async (q = "test") =>
    (
      await p
        .get("/api/doctors")
        .query({ q, specialization: specialization.toLowerCase() })
        .expect(200)
    ).body.doctors;
  const send = (consent = true) =>
    p.post("/api/connection").send({ doctorId: id, consent });
  assert.equal((await d.get("/api/practice")).body.listed, true);
  const byName = async () =>
    (await p.get("/api/doctors?q=Test").expect(200)).body.doctors.some(
      (row) => row.id === id,
    );
  assert.ok(await byName());
  await d.get("/api/doctors").expect(403);
  await p.put("/api/practice").send(profile).expect(403);
  await db.query("UPDATE users SET verification='rejected' WHERE id=$1", [id]);
  assert.equal(await byName(), false);
  await d.put("/api/practice").send(profile).expect(403);
  await db.query("UPDATE users SET verification='verified' WHERE id=$1", [id]);
  await d
    .put("/api/practice")
    .send({ specialization: "", listed: false })
    .expect(200);
  await send().expect(409);
  await d.put("/api/practice").send(profile).expect(200);
  assert.deepEqual(await search("unrelated"), []);
  const result = (await search()).find((row) => row.id === id);
  assert.equal(result.clinic, "Sample");
  assert.deepEqual(Object.keys(result).sort(), [
    "bio",
    "clinic",
    "id",
    "name",
    "registration",
    "specialization",
  ]);
  await send(false).expect(400);
  await d
    .put("/api/practice")
    .send({ ...profile, listed: false })
    .expect(200);
  assert.ok(!(await search()).some((row) => row.id === id));
  await send().expect(409);
  await d.put("/api/practice").send(profile).expect(200);
  await send().expect(201);
  await send().expect(409);
});
