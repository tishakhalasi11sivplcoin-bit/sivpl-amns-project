// Postgres-dump → MySQL migration.
//
// Reads the SQL dump file produced from the old Neon database
// (exports/sivpl-amns-database.sql), translates the Postgres-isms to
// MySQL syntax, then runs the INSERTs against the configured MySQL.
//
// Usage:
//   node migration/pg-to-mysql.mjs path/to/sivpl-amns-database.sql
//
// Reads DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD from mysql-mvc/.env
// (loaded explicitly via __dirname so cwd doesn't matter). Pass
// `--append` to skip the TRUNCATE step.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--")) ||
  path.resolve(__dirname, "../../../exports/sivpl-amns-database.sql");
const APPEND = args.includes("--append");

if (!fs.existsSync(file)) {
  console.error(`SQL dump not found at: ${file}`);
  console.error('Pass the path as the first arg, e.g.:');
  console.error('  node migration/pg-to-mysql.mjs /path/to/sivpl-amns-database.sql');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "3306", 10),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "sivpl_amns",
  multipleStatements: false,
});

console.log(`[migrate] connected to ${process.env.DB_NAME} @ ${process.env.DB_HOST}`);

// MySQL DDL — mirrors the Postgres schema exactly (same NOT NULL + defaults
// as the old `lib/db/src/schema/*.ts` Drizzle definitions).
const DDL = {
  trip_log: `
    CREATE TABLE IF NOT EXISTS trip_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entry_date DATE NOT NULL,
      date_display VARCHAR(32) NOT NULL,
      start_time VARCHAR(16) NOT NULL,
      stop_time VARCHAR(16) NOT NULL,
      activity VARCHAR(255) NOT NULL,
      sub_area VARCHAR(255) NOT NULL DEFAULT '',
      remarks TEXT NOT NULL,
      duration_minutes INT NOT NULL DEFAULT 0,
      shift VARCHAR(64) NOT NULL,
      report_type VARCHAR(64) NOT NULL,
      batch_id VARCHAR(64),
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX (entry_date), INDEX (report_type), INDEX (batch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  dispatch_log: `
    CREATE TABLE IF NOT EXISTS dispatch_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entry_date DATE NOT NULL,
      date_display VARCHAR(32) NOT NULL,
      shift VARCHAR(64) NOT NULL,
      time VARCHAR(16) NOT NULL,
      trip_no VARCHAR(32) NOT NULL DEFAULT '',
      vehicle_no VARCHAR(64) NOT NULL DEFAULT '',
      material_size VARCHAR(64) NOT NULL DEFAULT '',
      destination VARCHAR(128) NOT NULL DEFAULT '',
      remarks TEXT NOT NULL,
      next_trip_time VARCHAR(16) NOT NULL DEFAULT '',
      time_taken_min INT,
      driver_name VARCHAR(128) NOT NULL DEFAULT '',
      batch_id VARCHAR(64),
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX (entry_date), INDEX (destination), INDEX (vehicle_no), INDEX (batch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  equipment_log: `
    CREATE TABLE IF NOT EXISTS equipment_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entry_date DATE NOT NULL,
      date_display VARCHAR(32) NOT NULL,
      month VARCHAR(32) NOT NULL DEFAULT '',
      shift VARCHAR(64) NOT NULL DEFAULT '',
      department VARCHAR(128) NOT NULL DEFAULT '',
      filled_by VARCHAR(128) NOT NULL DEFAULT '',
      equipment VARCHAR(128) NOT NULL DEFAULT '',
      operator VARCHAR(128) NOT NULL DEFAULT '',
      opening_hmr DOUBLE, closing_hmr DOUBLE, running_hours DOUBLE,
      opening_km DOUBLE, closing_km DOUBLE, running_km DOUBLE,
      description TEXT NOT NULL, no_of_trips INT, remarks TEXT NOT NULL,
      batch_id VARCHAR(64),
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX (entry_date), INDEX (equipment), INDEX (department), INDEX (batch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  diesel_issue_log: `
    CREATE TABLE IF NOT EXISTS diesel_issue_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entry_date DATE NOT NULL,
      date_display VARCHAR(32) NOT NULL,
      shift VARCHAR(64) NOT NULL DEFAULT '',
      filled_by VARCHAR(128) NOT NULL DEFAULT '',
      equipment VARCHAR(128) NOT NULL DEFAULT '',
      operator VARCHAR(128) NOT NULL DEFAULT '',
      qty_litres DOUBLE NOT NULL DEFAULT 0,
      km_reading DOUBLE, hmr_reading DOUBLE,
      slip_sr_no VARCHAR(64) NOT NULL DEFAULT '',
      issued_by VARCHAR(128) NOT NULL DEFAULT '',
      remarks TEXT NOT NULL,
      km_photo_url VARCHAR(512), hmr_photo_url VARCHAR(512), slip_photo_url VARCHAR(512),
      batch_id VARCHAR(64),
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX (entry_date), INDEX (equipment), INDEX (batch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  equipment_capacity: `
    CREATE TABLE IF NOT EXISTS equipment_capacity (
      equipment VARCHAR(128) PRIMARY KEY,
      avg_qty_per_trip DOUBLE NOT NULL DEFAULT 0,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
};

for (const [name, ddl] of Object.entries(DDL)) {
  await conn.query(ddl);
  console.log(`[migrate] table ready: ${name}`);
  if (!APPEND) {
    await conn.query(`TRUNCATE TABLE ${name}`);
    console.log(`[migrate]   truncated existing data in ${name}`);
  }
}

// --- proper SQL statement splitter ---
//
// A naive line-by-line splitter is wrong: real PG INSERTs can wrap a
// multi-line `remarks` / `description` string across many lines. We must
// scan character by character, tracking whether we are inside a quoted
// string (with `''` as the embedded-quote escape), and emit a statement
// when we hit `;` OUTSIDE a string. Comments (-- … to EOL) are stripped.
function* splitStatements(sql) {
  let buf = "";
  let inString = false;
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];

    // strip line comments outside strings
    if (!inString && c === "-" && next === "-") {
      const nl = sql.indexOf("\n", i);
      i = nl === -1 ? sql.length : nl + 1;
      continue;
    }

    if (c === "'") {
      if (inString && next === "'") {
        // escaped single-quote: keep both, stay in string
        buf += "''";
        i += 2;
        continue;
      }
      inString = !inString;
      buf += c;
      i++;
      continue;
    }

    if (c === ";" && !inString) {
      const stmt = buf.trim();
      if (stmt) yield stmt;
      buf = "";
      i++;
      continue;
    }

    buf += c;
    i++;
  }
  const tail = buf.trim();
  if (tail) yield tail;
}

const sql = fs.readFileSync(file, "utf8");
let inserts = 0;
let errors = 0;
const firstErrors = [];

await conn.query("SET FOREIGN_KEY_CHECKS=0");

for (const stmt of splitStatements(sql)) {
  if (!stmt.toUpperCase().startsWith("INSERT INTO")) continue;

  // Translate Postgres-isms → MySQL:
  //  • "identifier"  →  `identifier`
  //  • 'val'::cast   →  'val'    (strip cast suffix)
  //  • ::cast        →  (none)   (strip bare cast, e.g. NULL::text)
  const mysqlStmt = stmt
    .replace(/"([a-zA-Z_][a-zA-Z0-9_]*)"/g, "`$1`")
    .replace(/::(jsonb|date|text|timestamptz|timestamp|regclass|integer)\b/gi, "");

  try {
    await conn.query(mysqlStmt);
    inserts++;
    if (inserts % 500 === 0) console.log(`[migrate]   ${inserts} rows…`);
  } catch (e) {
    errors++;
    if (firstErrors.length < 5) {
      firstErrors.push(`${e.message}\n   stmt: ${mysqlStmt.slice(0, 160)}…`);
    }
  }
}

await conn.query("SET FOREIGN_KEY_CHECKS=1");
await conn.end();

console.log(`\n[migrate] DONE`);
console.log(`  inserted: ${inserts}`);
console.log(`  errors:   ${errors}`);
if (firstErrors.length) {
  console.log(`\nFirst few errors:`);
  for (const e of firstErrors) console.log("  - " + e);
}
if (errors > 0) process.exit(1);
