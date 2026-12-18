// Ottaa tietokannasta johdonmukaisen varmuuskopion sovelluksen ollessa käynnissä
// ja poistaa yli KEEP_DAYS päivää vanhat kopiot.
// Käyttö: node scripts/backup.mjs [kohdekansio]
import { DatabaseSync, backup } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "moottorihuolto.db");
const dir = process.argv[2] ?? process.env.BACKUP_DIR ?? path.join(path.dirname(dbPath), "backups");
const keepDays = Number(process.env.KEEP_DAYS ?? 30);

fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16);
const target = path.join(dir, `moottorihuolto-${stamp}.db`);

const db = new DatabaseSync(dbPath, { readOnly: true });
await backup(db, target);
db.close();
console.log(`Varmuuskopio: ${target}`);

const cutoff = Date.now() - keepDays * 86400_000;
for (const f of fs.readdirSync(dir)) {
  const p = path.join(dir, f);
  if (f.startsWith("moottorihuolto-") && f.endsWith(".db") && fs.statSync(p).mtimeMs < cutoff) {
    fs.unlinkSync(p);
    console.log(`Poistettu vanha: ${f}`);
  }
}
