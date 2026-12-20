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
after(() => db.end());
