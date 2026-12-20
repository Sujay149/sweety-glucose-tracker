import { runReminders } from "./reminders.js";
import { db } from "./db.js";
async function run() {
  try {
    console.log(await runReminders());
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
if (process.argv.includes("--daily")) {
  const schedule = () => {
    const next = new Date();
    next.setUTCHours(15, 0, 0, 0);
    if (next <= new Date()) next.setUTCDate(next.getUTCDate() + 1);
    setTimeout(async () => {
      await run();
      schedule();
    }, next - Date.now());
  };
  schedule();
} else {
  await run();
  await db.end();
}
