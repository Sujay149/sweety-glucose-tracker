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
  const {
    rows: [doctor],
  } = await client.query(
    "INSERT INTO users(name,email,hash,role) VALUES('Dr. Rao','doctor@example.com',$1,'doctor') ON CONFLICT DO NOTHING RETURNING id",
    [await bcrypt.hash("SweetyDoctor42", 12)],
  );
  if (doctor) {
    for (const [index, name] of ["Sam Rivera", "Alex Chen"].entries()) {
      const {
        rows: [patient],
      } = await client.query(
        "INSERT INTO users(name,email,hash) VALUES($1,$2,'!') RETURNING id",
        [name, "sample-" + crypto.randomUUID()],
      );
      await populate(client, patient.id, today());
      if (index)
        await client.query("UPDATE readings SET value=value+9 WHERE owner=$1", [
          patient.id,
        ]);
      await client.query("INSERT INTO assignments VALUES ($1,$2)", [
        doctor.id,
        patient.id,
      ]);
    }
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await db.end();
}
