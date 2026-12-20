import "dotenv/config";
import pg from "pg";
if (!process.env.DATABASE_URL) throw Error("Configure DATABASE_URL in .env");
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await db.query(`
CREATE TABLE IF NOT EXISTS users(
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, hash text NOT NULL);
ALTER TABLE users ADD COLUMN IF NOT EXISTS demo_expires_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'patient' CHECK(role IN ('patient','doctor'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS report_version bigint NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS assignments(
 doctor integer REFERENCES users ON DELETE CASCADE,
 patient integer REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY(doctor,patient), CHECK(doctor<>patient));
CREATE TABLE IF NOT EXISTS readings(
 id serial PRIMARY KEY, owner integer NOT NULL REFERENCES users ON DELETE CASCADE,
 day date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 3),
 value smallint NOT NULL CHECK(value BETWEEN 40 AND 600),
 UNIQUE(owner,day,slot));`);
