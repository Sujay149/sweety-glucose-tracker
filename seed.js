import { db } from "./db.js";
import bcrypt from "bcryptjs";
import { today } from "./shared.js";
import { populate, demoEmail } from "./demo.js";

const client = await db.connect();
try {
  await client.query("BEGIN");
  const {
    rows: [user],
  } = await client.query(
    "INSERT INTO users(name,email,hash) VALUES('Maya Patel',$1,$2) ON CONFLICT DO NOTHING RETURNING id",
    [demoEmail, await bcrypt.hash("SweetyDemo42", 12)],
  );
  if (user) await populate(client, user.id, today());
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await db.end();
}
