import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { db } from "./db.js";

// Keep the seeded assignments separate from opt-in connections.
// Both patient listing and every report request use this authorization query.
export const authorizedPatients = `
SELECT a.patient FROM assignments a JOIN users d ON d.id=a.doctor
JOIN users p ON p.id=a.patient
WHERE a.doctor=$1 AND d.email='doctor@example.com' AND p.hash='!'
UNION ALL
SELECT l.patient FROM doctor_links l JOIN users d ON d.id=l.doctor
WHERE l.doctor=$1 AND l.status='accepted' AND d.verification='verified' AND d.role='doctor'`;

export const connections = Router();
function fail(res, message, status = 403) {
  return res.status(status).json({ error: message });
}
function patient(req, res, next) {
  if (req.session.user.role === "doctor" || req.session.user.demo)
    return fail(res, "Use a personal patient account.");
  next();
}
function doctor(req, res, next) {
  if (req.session.user.role !== "doctor")
    return fail(res, "Doctor access required.");
  next();
}
connections.get("/practice", doctor, async (req, res) => {
  const {
    rows: [profile],
  } = await db.query(
    "SELECT doctor_code AS code,verification,email='doctor@example.com' AS demo FROM users WHERE id=$1 AND role='doctor'",
    [req.owner],
  );
  if (!profile) return fail(res, "Doctor account unavailable.");
  const requests =
    profile.verification === "verified"
      ? (
          await db.query(
            "SELECT l.id,u.name FROM doctor_links l JOIN users u ON u.id=l.patient WHERE doctor=$1 AND status='pending' ORDER BY l.id",
            [req.owner],
          )
        ).rows
      : [];
  res.json({ ...profile, requests });
});
connections.get("/connection", patient, async (req, res) => {
  const {
    rows: [link],
  } = await db.query(
    "SELECT l.id,l.status,u.name,u.doctor_code AS code,u.verification FROM doctor_links l JOIN users u ON u.id=l.doctor WHERE l.patient=$1",
    [req.owner],
  );
  res.json({ link: link || null });
});
const limit = rateLimit({
  windowMs: 60000,
  limit: 30,
  keyGenerator: (req) => String(req.owner),
  message: { error: "Try again in a minute." },
});
connections.post("/lookup", patient, limit, async (req, res) => {
  const code = String(req.body?.code || "")
    .trim()
    .toUpperCase();
  const {
    rows: [match],
  } = await db.query(
    "SELECT name,doctor_code AS code FROM users WHERE role='doctor' AND verification='verified' AND doctor_code=$1",
    [code],
  );
  if (!match)
    return fail(
      res,
      "No verified doctor found. Check the code with your doctor.",
      404,
    );
  res.json(match);
});
connections.post("/connection", patient, limit, async (req, res) => {
  if (req.body?.consent !== true)
    return fail(res, "Confirm sharing before requesting access.", 400);
  const result = await db.query(
    `INSERT INTO doctor_links(doctor,patient)
SELECT d.id,p.id FROM users d CROSS JOIN users p
WHERE p.id=$1 AND p.role='patient' AND p.demo_expires_at IS NULL AND p.email<>'maya@example.com'
AND d.doctor_code=$2 AND d.verification='verified' AND d.role='doctor'
ON CONFLICT(patient) DO NOTHING RETURNING id`,
    [req.owner, req.body.code],
  );
  if (!result.rowCount)
    return fail(
      res,
      "Check the doctor code or clear your current connection first.",
      409,
    );
  res.status(201).json(result.rows[0]);
});
connections.delete("/connection/:id", patient, async (req, res) => {
  const result = await db.query(
    "DELETE FROM doctor_links WHERE patient=$1 AND id::text=$2",
    [req.owner, req.params.id],
  );
  if (!result.rowCount)
    return fail(res, "That connection has already changed.", 404);
  res.json({});
});
connections.post("/requests/:id", doctor, async (req, res) => {
  const decision = req.body?.decision;
  if (!["accepted", "declined"].includes(decision))
    return fail(res, "Choose accept or decline.", 400);
  const result = await db.query(
    `UPDATE doctor_links l SET status=$3 FROM users d WHERE d.id=l.doctor AND d.verification='verified' AND l.doctor=$1 AND l.id::text=$2 AND l.status='pending'`,
    [req.owner, req.params.id, decision],
  );
  if (!result.rowCount)
    return fail(res, "This request is no longer available.", 409);
  res.json({});
});
