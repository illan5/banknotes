// Downloads the PRODUCTION database and every photo to a folder outside the repo,
// because it holds private photos. It only reads from production.
// Usage: npm run backup [folder]   (default: ~/banknotes-backups)
// To restore: apply the migrations to an empty database, run data.sql and upload photos/.
import { execFile } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

const run = promisify(execFile);
const config = readFileSync("cloudflare.config.ts", "utf8");
const databaseId = config.match(/bindings\.d1\(\{ id: "([^"]+)"/)[1];
const bucket = config.match(/bindings\.r2\(\{ name: "([^"]+)"/)[1];

const root = resolve(process.argv[2] ?? join(homedir(), "banknotes-backups"));
const inRepo = relative(process.cwd(), root);
if (!inRepo.startsWith("..")) throw new Error("Choose a folder outside the repo, which is public");
const folder = join(root, new Date().toISOString().slice(0, 19).replaceAll(":", "-"));

const cf = async (args, encoding = "utf8") =>
  (await run("node_modules/.bin/cf", args, { encoding, maxBuffer: 64 * 1024 * 1024 })).stdout;
async function query(sql) {
  const [{ results }] = JSON.parse(await cf(["d1", "raw", databaseId, "--sql", sql]));
  return results;
}

// Parents first, because of the foreign keys
const TABLES = [
  "currencies",
  "currency_translations",
  "currency_countries",
  "exchange_rates",
  "friends",
  "banknotes",
  "banknote_translations",
  "site_texts",
];
const known = new Set([...TABLES, "d1_migrations"]);
const { rows: existing } = await query("SELECT name FROM sqlite_master WHERE type = 'table'");
const missing = existing.flat().filter((name) => !known.has(name) && !/^(_cf|sqlite)_/.test(name));
if (missing.length > 0) throw new Error(`Add these tables to the backup: ${missing.join(", ")}`);

const literal = (value) =>
  value === null ? "NULL" : typeof value === "number" ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
const tables = await Promise.all(TABLES.map((name) => query(`SELECT * FROM ${name}`)));
const sql = tables.flatMap(({ columns, rows }, i) =>
  rows.map((row) => `INSERT OR REPLACE INTO ${TABLES[i]} (${columns.join(", ")}) VALUES (${row.map(literal).join(", ")});`),
);

// Proof that it can be restored: a new database gets the migrations and then the data
// Only the migrations that production has: before a release there can be new ones.
const applied = new Set((await query("SELECT name FROM d1_migrations")).rows.flat());
const copy = new DatabaseSync(":memory:");
for (const file of readdirSync("migrations").sort().filter((name) => applied.has(name))) copy.exec(readFileSync(join("migrations", file), "utf8"));
copy.exec(sql.join("\n"));
TABLES.forEach((name, i) => {
  const { total } = copy.prepare(`SELECT count(*) AS total FROM ${name}`).get();
  if (total !== tables[i].rows.length) throw new Error(`${name}: ${total} rows restored, not ${tables[i].rows.length}`);
});

mkdirSync(folder, { recursive: true });
chmodSync(root, 0o700); // only for this user
writeFileSync(join(folder, "data.sql"), `${sql.join("\n")}\n`);

const PAGE = 1000;
const objects = JSON.parse(await cf(["r2", "objects", "list", "--bucket-name", bucket, "--per-page", String(PAGE)]));
if (objects.length >= PAGE) throw new Error("Too many photos for one page: this script needs pagination");
const pending = [...objects];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let object = pending.pop(); object; object = pending.pop()) {
      const file = resolve(folder, "photos", object.key);
      if (!file.startsWith(join(folder, "photos") + sep)) throw new Error(`Strange key: ${object.key}`);
      const bytes = await cf(["r2", "objects", "get", object.key, "--bucket-name", bucket], "buffer");
      if (bytes.length !== object.size) throw new Error(`${object.key}: ${bytes.length} bytes, not ${object.size}`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, bytes);
    }
  }),
);

const count = (name) => tables[TABLES.indexOf(name)].rows.length;
console.log(`${folder}\n${count("banknotes")} banknotes, ${count("friends")} friends, ${objects.length} photos. Restore tested.`);
