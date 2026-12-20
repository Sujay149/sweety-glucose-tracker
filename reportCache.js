import Redis from "ioredis";
import { db } from "./db.js";

let redis;
function client() {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL, {
      connectTimeout: 1800,
      commandTimeout: 2200,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    redis.on("error", () => {});
    redis.on("end", () => {
      redis = undefined;
    });
  }
  return redis;
}
const key = (owner) => "sweety:v1:reports:" + owner;
export async function invalidate(owner) {
  if (!process.env.REDIS_URL) return;
  try {
    await client().del(key(owner));
  } catch {
    /* PostgreSQL version also changes on writes. */
  }
}
export async function reportFor(owner, day, period, load, res) {
  if (!process.env.REDIS_URL) return load();
  // Use a committed revision to reject stale entries after outages or concurrent fills.
  const {
    rows: [account],
  } = await db.query("SELECT report_version FROM users WHERE id=$1", [owner]);
  if (!account) return load();
  const field = [account.report_version, day, period].join("/");
  try {
    const hit = await client().hget(key(owner), field);
    if (hit) {
      const result = JSON.parse(hit);
      res.set("X-Report-Cache", "HIT");
      return result;
    }
  } catch {
    res.set("X-Report-Cache", "BYPASS");
    return load();
  }
  const result = await load();
  try {
    await client()
      .multi()
      .hset(key(owner), field, JSON.stringify(result))
      .expire(key(owner), 300)
      .exec();
    res.set("X-Report-Cache", "MISS");
  } catch {
    res.set("X-Report-Cache", "BYPASS");
  }
  return result;
}
export function closeCache() {
  redis?.disconnect();
}
