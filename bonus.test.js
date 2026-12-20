import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { db } from "./db.js";
import { app } from "./server.js";
import { closeCache } from "./reportCache.js";
after(async () => {
  closeCache();
  await db.end();
});
async function account(t) {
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
    .send({ ...details, role: "doctor" })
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
test("only assigned doctors can read patient reports and doctors cannot edit", async (t) => {
  const patient = await account(t),
    doctor = await account(t);
  await patient.agent.get("/api/patients").expect(403);
  await doctor.agent.get("/api/patients").expect(403);
  await db.query("UPDATE users SET role='doctor' WHERE id=$1", [doctor.id]);
  await doctor.agent.post("/api/login").send(doctor.details).expect(200);
  const url = path + "?day=" + day + "&patient=" + patient.id;
  await doctor.agent.get(url).expect(403);
  await db.query("INSERT INTO assignments VALUES($1,$2)", [
    doctor.id,
    patient.id,
  ]);
  const {
    body: { id },
  } = await patient.agent.post(path).send({ day, slot: 0, value: 95 });
  assert.equal((await doctor.agent.get(url).expect(200)).body.high, 95);
  await doctor.agent.post(path).send({ day, value: 99, slot: 1 }).expect(403);
  await doctor.agent.delete(path + "/" + id).expect(403);
  await doctor.agent
    .put(path + "/" + id)
    .send({ day, value: 101, slot: 1 })
    .expect(403);
  await db.query("DELETE FROM assignments WHERE doctor=$1", [doctor.id]);
  await doctor.agent.get(url).expect(403);
});
test("reminder endpoint requires the scheduler credential", async () => {
  await request(app).get("/api/cron/reminders").expect(401);
});
