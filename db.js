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
ALTER TABLE users ADD COLUMN IF NOT EXISTS specialization text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS clinic text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS listed boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS registration_number text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS doctor_code text UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification text CHECK(verification IN ('pending','verified','rejected'));
CREATE UNIQUE INDEX IF NOT EXISTS verified_registration ON users(registration_number) WHERE verification='verified';
CREATE TABLE IF NOT EXISTS doctor_links(
 id serial PRIMARY KEY, doctor integer NOT NULL REFERENCES users ON DELETE CASCADE,
 patient integer UNIQUE NOT NULL REFERENCES users ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined')),
 CHECK(doctor<>patient));
CREATE INDEX IF NOT EXISTS links_by_doctor ON doctor_links(doctor);
CREATE TABLE IF NOT EXISTS readings(
 id serial PRIMARY KEY, owner integer NOT NULL REFERENCES users ON DELETE CASCADE,
 day date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 3),
 value smallint NOT NULL CHECK(value BETWEEN 40 AND 600),
 UNIQUE(owner,day,slot));`);
