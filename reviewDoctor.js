// Vercel CLI merges local .env values. Explicitly select the hosted Neon URL.
if (process.argv[2] === "--live") {
  const url = process.env.DATABASE_URL_UNPOOLED;
  if (!url || !new URL(url).hostname.endsWith(".neon.tech"))
    throw Error("No hosted Neon connection was provided.");
  process.env.DATABASE_URL = url;
  process.argv.splice(2, 1);
}
const { db } = await import("./db.js");
const [action = "list", code] = process.argv.slice(2);
try {
  if (action === "list") {
    console.table(
      (
        await db.query(
          "SELECT doctor_code,name,email,specialization,registration_number,verification FROM users WHERE role='doctor' AND doctor_code IS NOT NULL ORDER BY id",
        )
      ).rows,
    );
  } else {
    if (!["approve", "reject", "suspend"].includes(action) || !code)
      throw Error(
        "Run npm run doctors -- list, approve CODE, reject CODE or suspend CODE",
      );
    const status = action === "approve" ? "verified" : "rejected";
    const result = await db.query(
      "UPDATE users SET verification=$1, listed=($1='verified') WHERE role='doctor' AND doctor_code=$2 AND verification=$3 RETURNING doctor_code,verification",
      [
        status,
        code.toUpperCase(),
        action === "suspend" ? "verified" : "pending",
      ],
    );
    if (!result.rowCount)
      throw Error("Check the code and current verification status.");
    console.table(result.rows);
  }
} finally {
  await db.end();
}
