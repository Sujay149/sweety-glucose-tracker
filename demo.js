import { db } from "./db.js";
import { randomUUID } from "node:crypto";

export const demoEmail = "maya@example.com";

// A single SQL statement creates all 62 days. Keep dinner free on the last day.
export async function populate(client, owner, lastDay) {
  await client.query(
    `INSERT INTO readings(owner,day,slot,value)
SELECT $1, $2::date - n, s,
 (ARRAY[94,132,118,124])[s+1] + round(13*sin(n*(2+s)))::int
FROM generate_series(0,61) n CROSS JOIN generate_series(0,3) s
WHERE n>0 OR s<3`,
    [owner, lastDay],
  );
}

export async function demoSession(name, day) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM users WHERE demo_expires_at < now()");
    // No @ in the internal identifier, so this owner cannot be used for login.
    const {
      rows: [owner],
    } = await client.query(
      `INSERT INTO users(name,email,hash,demo_expires_at)
VALUES($1,$2,'!',now()+interval '9 hours') RETURNING id,name`,
      [name, "demo-" + randomUUID()],
    );
    await populate(client, owner.id, day);
    await client.query("COMMIT");
    return { ...owner, demo: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
