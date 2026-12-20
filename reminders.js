import { Queue, Worker, QueueEvents } from "bullmq";
import Redis from "ioredis";
import { demoEmail } from "./demo.js";
import { db } from "./db.js";
import { calendarDay } from "./shared.js";

// One bounded worker invocation per scheduled run, suitable for serverless hosting.
export function reminderJobId(day, scheduled) {
  return (scheduled ? "scheduled-" : "daily-") + day;
}

export async function runReminders(
  day = calendarDay("Asia/Kolkata"),
  scheduled = false,
) {
  if (!process.env.REDIS_URL) throw Error("Set REDIS_URL");
  const connection = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    connectTimeout: 4000,
    retryStrategy: (n) => (n < 3 ? 500 : null),
  });
  connection.on("error", () => {});
  const name = "sweety-reminders";
  const queue = new Queue(name, { connection });
  const events = new QueueEvents(name, { connection });
  const worker = new Worker(
    name,
    async (job) => {
      const { rows } = await db.query(
        `SELECT u.id,count(r.id)::int AS count FROM users u
LEFT JOIN readings r ON r.owner=u.id AND r.day=$1
WHERE u.role='patient' AND u.demo_expires_at IS NULL AND u.hash<>'!' AND u.email<>$2
GROUP BY u.id HAVING count(r.id)<4`,
        [job.data.day, demoEmail],
      );
      for (const user of rows)
        console.log(
          "Daily reminder",
          job.data.day,
          "patient",
          user.id,
          "remaining slots",
          4 - user.count,
        );
      return { day: job.data.day, reminders: rows.length };
    },
    { connection },
  );
  for (const component of [worker, events, queue])
    component.on("error", () =>
      console.warn("Reminder queue connection error"),
    );
  try {
    await events.waitUntilReady();
    const job = await queue.add(
      "daily",
      { day },
      {
        jobId: reminderJobId(day, scheduled),
        removeOnComplete: 7,
        removeOnFail: true,
      },
    );
    return await job.waitUntilFinished(events, 20000);
  } finally {
    await Promise.allSettled([worker.close(), events.close(), queue.close()]);
    connection.disconnect();
  }
}
