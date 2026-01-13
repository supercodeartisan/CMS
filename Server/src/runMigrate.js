import "dotenv/config";
import { migrate } from "./migrate.js";

/**
 * Standalone migration runner for deploy.
 * Usage: npm run migrate
 * Requires MYSQL_* env vars (or .env).
 */
migrate()
  .then(() => {
    console.log("Migration done.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
