import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
const pg = new EmbeddedPostgres({
  databaseDir: "./data/db",
  user: "postgres",
  password: "localdemo",
  port: 55432,
  persistent: true,
});
if (!existsSync("./data/db/PG_VERSION")) await pg.initialise();
await pg.start();
process.on("SIGINT", async () => {
  await pg.stop();
  process.exit();
});
