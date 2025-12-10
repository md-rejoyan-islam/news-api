import fs from "fs";
import type { RowDataPacket } from "mysql2";
import path from "path";
import { closeDB, connectDB } from "./config/db";
import secret from "./config/secret";

async function runMigrations() {
  console.log("📦 Running migrations...");

  const db = await connectDB();

  await db.query(`CREATE DATABASE IF NOT EXISTS \`${secret.datebase_name}\`;`);
  await db.query(`USE \`${secret.datebase_name}\`;`);

  // Create migration history table if it doesn't exist
  await db.query(`
    CREATE TABLE IF NOT EXISTS migrations_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // List files sorted alphabetically (ensures order: 001_, 002_, etc.)
  const migrationsDir = path.join(process.cwd(), "migrations");
  if (!fs.existsSync(migrationsDir)) {
    console.log("⚠️ No migrations folder found. Creating...");
    fs.mkdirSync(migrationsDir, { recursive: true });
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("📭 No migration files found.");
    await closeDB();
    process.exit(0);
  }

  // Get executed migrations
  const [executed] = await db.query<RowDataPacket[]>(
    "SELECT filename FROM migrations_history"
  );
  const executedFiles = executed.map((row) => row.filename as string);

  for (const file of files) {
    if (executedFiles.includes(file)) {
      console.log(`⏩ Skip: ${file}`);
      continue;
    }

    console.log(`🚀 Running: ${file}`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");

    try {
      await db.query(sql);
      await db.query("INSERT INTO migrations_history (filename) VALUES (?)", [
        file,
      ]);
      console.log(`✅ Completed: ${file}`);
    } catch (err) {
      console.error(`❌ Error in file: ${file}`);
      console.error(err);
      await closeDB();
      process.exit(1);
    }
  }

  console.log("🎉 All migrations applied.");
  await closeDB();
  process.exit(0);
}

runMigrations();
