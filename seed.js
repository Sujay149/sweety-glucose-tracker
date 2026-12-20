import { db } from "./db.js";
import bcrypt from "bcryptjs";
import { today } from "./shared.js";
const user = (
  await db.query(
    "INSERT INTO users(name,email,hash) VALUES('Maya Patel','maya@example.com',$1) ON CONFLICT DO NOTHING RETURNING id",
    [await bcrypt.hash("SweetyDemo42", 12)],
  )
).rows[0];
if (user)
  for (let i = 0; i < 62; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    for (let slot = 0; slot < (i === 0 ? 3 : 4); slot++)
      await db.query(
        "INSERT INTO readings(owner,day,slot,value) VALUES ($1,$2,$3,$4)",
        [
          user.id,
          today(date),
          slot,
          [94, 132, 118, 124][slot] +
            Math.round(13 * Math.sin(i * 2 + slot * i)),
        ],
      );
  }
await db.end();
