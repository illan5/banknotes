// Fills the LOCAL database and bucket with invented sample banknotes, drawn by
// design/mock/notes.js. It replaces any local banknotes and friends and never touches
// production: every cf command below runs with --local.
// Usage: npm run seed:local
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import sharp from "sharp";

const config = readFileSync("cloudflare.config.ts", "utf8");
const databaseId = config.match(/bindings\.d1\(\{ id: "([^"]+)"/)[1];
const bucket = config.match(/bindings\.r2\(\{ name: "([^"]+)"/)[1];

const RATE_DATE = "2026-12-28";
const RATES = { CRC: 474.31044, JPY: 173.228998, FJD: 2.471538, NOK: 10.652533, ZAR: 18.984197, KHR: 4365.263158, ISK: 135.824059, MXN: 21.250829 };
// kind, currency, country, denomination, year, friend, description, status (published by default)
const NOTES = [
  ["sloth", "CRC", "CR", 10000, 2009, "Marta", "En una cara está José Figueres Ferrer, que abolió el ejército del país en 1948. En la otra, un perezoso entre las ramas del bosque."],
  ["shark", "CRC", "CR", 2000, 2009, "Marta", "Mauro Fernández Acuña, que reformó la educación del país. En el reverso, un tiburón toro y la vida del arrecife."],
  ["hummingbird", "CRC", "CR", 20000, 2009, "Luis", "La escritora Carmen Lyra. En el reverso, un colibrí volcanero en el páramo."],
  ["wave", "JPY", "JP", 1000, 2024, "Kenji", "El bacteriólogo Kitasato Shibasaburō. En el reverso, La gran ola de Kanagawa, de Hokusai."],
  ["ball", "FJD", "FJ", 7, 2017, "Lucía", "Un valor rarísimo, el 7, para celebrar el oro olímpico de Fiyi en rugby a siete en Río 2016."],
  ["ship", "NOK", "NO", 100, 2016, "Andrés", "El barco vikingo de Gokstad. Toda la serie está dedicada al mar."],
  ["lighthouse", "NOK", "NO", 50, 2017, "Andrés", "El faro de Utvær, en el punto más occidental de Noruega."],
  ["rhino", "ZAR", "ZA", 10, 2012, "Paula", "Nelson Mandela en una cara y un rinoceronte en la otra."],
  ["bridge", "KHR", "KH", 500, 2014, "Marta", "El rey Norodom Sihamoní. En el reverso, los puentes que cruzan el Mekong."],
  ["bird", "ISK", "IS", 10000, 2013, "Tomás", "El poeta Jónas Hallgrímsson y un chorlito dorado, el pájaro que anuncia la primavera en Islandia."],
  ["monastery", "BGN", "BG", 1, 1999, "Elena", "San Juan de Rila y el monasterio que fundó en las montañas. Bulgaria cambió el lev por el euro en 2026."],
  ["axolotl", "MXN", "MX", 50, 2021, "Lucía", "La fundación de Tenochtitlan. En el reverso, un ajolote entre las plantas de Xochimilco.", "draft"],
];

const cf = (...args) =>
  execFileSync("node_modules/.bin/cf", [...args, "--local"], { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
const quote = (text) => `'${text.replaceAll("'", "''")}'`;

const drawNote = vm.runInNewContext(`${readFileSync("design/mock/notes.js", "utf8")}; drawNote`);
const paper = await sharp("design/mock/paper.png").resize(1020, 480, { fit: "fill" }).toBuffer();

// Turns the HTML drawing into a transparent WebP, like a real cropped photo
async function render(kind, isPortrait, file) {
  const html = drawNote(kind, isPortrait, "");
  const [, style] = html.match(/^<span style="([^"]+)"/);
  const colors = Object.fromEntries([...style.matchAll(/--(\w):(#\w+)/g)].map((m) => [m[1], m[2]]));
  const outline = style.match(/polygon\(([^)]+)\)/)[1].split(",")
    .map((point) => { const [x, y] = point.split(" ").map(parseFloat); return `${x * 10.2},${y * 4.8}`; }).join(" ");
  const svg = html.match(/<svg[\s\S]*<\/svg>/)[0]
    .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="480" ')
    .replace(/var\(--(\w)\)/g, (_, name) => colors[name]);
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="480"><polygon points="${outline}"/></svg>`;
  await sharp(Buffer.from(svg))
    .composite([{ input: paper }, { input: Buffer.from(mask), blend: "dest-in" }])
    .webp({ quality: 85 })
    .toFile(file);
}

const folder = mkdtempSync(join(tmpdir(), "banknotes-seed-"));
try {
  cf("d1", "migrations", "apply", databaseId);

  // Each upload starts its own local runtime, so photos already there are skipped
  const stored = cf("r2", "objects", "list", "--bucket-name", bucket, "--prefix", "public/sample/");
  const sql = ["DELETE FROM banknote_translations", "DELETE FROM banknotes", "DELETE FROM friends"];
  const friends = [...new Set(NOTES.map((note) => note[5]))];
  friends.forEach((name, i) => sql.push(`INSERT INTO friends (id, name) VALUES (${i + 1}, ${quote(name)})`));
  for (const [i, [kind, currency, country, denomination, year, by, description, status = "published"]] of NOTES.entries()) {
    const id = i + 1;
    // The drawing with the motif is used as the front because all portraits look the same
    for (const [side, isPortrait] of [["front", false], ["back", true]]) {
      const key = `public/sample/${kind}-${side}.webp`;
      if (stored.includes(`"${key}"`)) continue;
      const file = join(folder, `${kind}-${side}.webp`);
      await render(kind, isPortrait, file);
      cf("r2", "objects", "put", key, "--bucket-name", bucket, "--file", file, "--content-type", "image/webp");
    }
    sql.push(
      `INSERT INTO banknotes (id, currency_code, country_code, denomination, year, friend_id, front_photo_key, back_photo_key, status, created_at)
       VALUES (${id}, '${currency}', '${country}', ${denomination}, ${year}, ${friends.indexOf(by) + 1}, 'public/sample/${kind}-front.webp', 'public/sample/${kind}-back.webp', '${status}', '2026-01-${String(id).padStart(2, "0")}T12:00:00.000Z')`,
      `INSERT INTO banknote_translations (banknote_id, locale, description) VALUES (${id}, 'es', ${quote(description)})`,
    );
  }
  for (const [code, rate] of Object.entries(RATES)) {
    sql.push(`INSERT OR REPLACE INTO exchange_rates (currency_code, units_per_eur, rate_date) VALUES ('${code}', ${rate}, '${RATE_DATE}')`);
  }
  cf("d1", "raw", databaseId, "--sql", sql.join(";\n"));
  console.log(`Seeded ${NOTES.length} sample banknotes locally.`);
} finally {
  rmSync(folder, { recursive: true });
}
