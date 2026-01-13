/**
 * One-off script: load raw .pkl file contents into profile.model for test1 and test2.
 * Run from Server directory: node scripts/seed-model-files.js
 *
 * Expects pickle files at (relative to project root CMS-API):
 *   Model/20260128_125004.pkl  -> profile named "test1"
 *   Model/20260204_061544.pkl  -> profile named "test2"
 *
 * Or set env MODEL_DIR or pass paths as args:
 *   node scripts/seed-model-files.js [path/to/file1.pkl] [path/to/file2.pkl]
 */

import { readFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import pool from "../src/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..", "..");
dotenv.config({ path: path.join(projectRoot, ".env") });

const DEFAULT_MAPPING = [
  { name: "test1", file: "Model/20260128_125004.pkl" },
  { name: "test2", file: "Model/20260204_061544.pkl" },
];

async function main() {
  const args = process.argv.slice(2);
  const mapping = args.length >= 2
    ? [
        { name: "test1", file: args[0] },
        { name: "test2", file: args[1] },
      ]
    : DEFAULT_MAPPING;

  const conn = await pool.getConnection();
  try {
    for (const { name, file } of mapping) {
      const absolutePath = path.isAbsolute(file) ? file : path.join(projectRoot, file);
      let raw;
      try {
        raw = await readFile(absolutePath);
      } catch (e) {
        console.error(`Failed to read ${absolutePath}:`, e.message);
        continue;
      }

      const [rows] = await conn.execute(
        "SELECT id, name FROM profiles WHERE name = ? LIMIT 1",
        [name]
      );
      if (rows.length === 0) {
        console.warn(`No profile named "${name}" found. Skipping ${file}.`);
        continue;
      }

      await conn.execute("UPDATE profiles SET model = ? WHERE name = ?", [raw, name]);
      console.log(`Updated profile "${name}" with ${raw.length} bytes from ${file}.`);
    }
  } finally {
    conn.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
