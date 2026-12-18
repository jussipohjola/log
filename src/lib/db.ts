import "server-only";
import { createClient, type Client, type InStatement, type Transaction } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";

/**
 * Tuotannossa (Vercel) käytetään Turso-tietokantaa: TURSO_DATABASE_URL + TURSO_AUTH_TOKEN.
 * Paikallisesti ilman näitä käytetään tiedostoa data/moottorihuolto.db.
 */
function databaseUrl() {
  if (process.env.TURSO_DATABASE_URL) return process.env.TURSO_DATABASE_URL;
  const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "moottorihuolto.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return "file:" + file;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'mekaanikko' CHECK (role IN ('admin','mekaanikko')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  team TEXT,
  business_id TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS engines (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  make TEXT NOT NULL DEFAULT 'IAME',
  model TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  seal_number TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS engines_serial ON engines(serial_number);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  engine_id INTEGER NOT NULL REFERENCES engines(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'vastaanotettu',
  received_date TEXT NOT NULL,
  completed_date TEXT,
  hours_reading REAL,
  mechanic_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_request TEXT,
  findings TEXT,
  recommendations TEXT,
  seal_number_out TEXT,
  invoice_number INTEGER UNIQUE,
  invoice_date TEXT,
  due_date TEXT,
  reference_number TEXT,
  paid_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS services_engine ON services(engine_id);

CREATE TABLE IF NOT EXISTS service_actions (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS measurements (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT
);

CREATE TABLE IF NOT EXISTS parts (
  id INTEGER PRIMARY KEY,
  part_number TEXT,
  name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL DEFAULT 0,
  vat_percent REAL NOT NULL DEFAULT 25.5,
  stock INTEGER,
  active INTEGER NOT NULL DEFAULT 1
);

-- Laskurivit: varaosat, työ ja muut. Hinnat tallennetaan rivikohtaisesti (ALV 0 %),
-- jotta myöhemmät hinnanmuutokset eivät muuta vanhoja laskuja.
CREATE TABLE IF NOT EXISTS service_lines (
  id INTEGER PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('osa','tyo','muu')),
  part_id INTEGER REFERENCES parts(id) ON DELETE SET NULL,
  part_number TEXT,
  description TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'kpl',
  unit_price_cents INTEGER NOT NULL,
  vat_percent REAL NOT NULL,
  discount_percent REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS action_templates (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS measurement_templates (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  unit TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`;

const DEFAULT_ACTIONS = [
  "Moottorin purku ja pesu",
  "Männän ja männänrenkaan vaihto",
  "Männäntapin ja pikkupään laakerin vaihto",
  "Kiertokangen vaihto",
  "Kampiakselin runkolaakereiden vaihto",
  "Kampiakselin tiivisteiden vaihto",
  "Kampiakselin tarkastus ja linjaus",
  "Sylinterin mittaus ja tarkastus",
  "Sylinterin hoonaus",
  "Squish-mittaus ja säätö",
  "Palotilan tilavuuden mittaus",
  "Läppäventtiilin (reed) tarkastus / vaihto",
  "Kaasuttimen huolto ja säätö",
  "Vesipumpun tarkastus / huolto",
  "Kytkimen tarkastus / vaihto",
  "Käynnistysmoottorin ja Bendixin tarkastus",
  "Sytytyksen tarkastus",
  "Tiivisteiden vaihto",
  "Sytytystulpan vaihto",
  "Koeajo / dynoajo",
  "Sinetöinti",
];

const DEFAULT_MEASUREMENTS: [string, string][] = [
  ["Sylinterin halkaisija", "mm"],
  ["Männän halkaisija", "mm"],
  ["Männän välys", "mm"],
  ["Männänrenkaan päätyvälys", "mm"],
  ["Squish", "mm"],
  ["Palotilan tilavuus", "cc"],
  ["Kampiakselin sivuvälys", "mm"],
  ["Kiertokangen sivuvälys", "mm"],
  ["Puristus", "bar"],
];

const DEFAULT_SETTINGS: Record<string, string> = {
  company_name: "Centodieci Racing",
  company_business_id: "",
  company_address: "",
  company_email: "",
  company_phone: "",
  company_iban: "",
  company_bic: "",
  labor_rate_cents: "6000",
  vat_percent: "25.5",
  payment_terms_days: "14",
  interval_top_end_hours: "10",
  interval_full_hours: "25",
  next_invoice_number: "1001",
};


let client: Client | undefined;
let ready: Promise<void> | undefined;

function getClient(): Client {
  client ??= createClient({ url: databaseUrl(), authToken: process.env.TURSO_AUTH_TOKEN });
  return client;
}

/** Luo taulut ja oletustiedot kerran prosessia kohden. */
function init(): Promise<void> {
  ready ??= (async () => {
    const c = getClient();
    await c.executeMultiple(SCHEMA);
    const stmts: InStatement[] = [];
    const n = async (t: string) => Number((await c.execute(`SELECT COUNT(*) AS n FROM ${t}`)).rows[0].n);
    if ((await n("action_templates")) === 0)
      DEFAULT_ACTIONS.forEach((a, i) => stmts.push({ sql: "INSERT OR IGNORE INTO action_templates (name, sort) VALUES (?, ?)", args: [a, i] }));
    if ((await n("measurement_templates")) === 0)
      DEFAULT_MEASUREMENTS.forEach(([name, unit], i) =>
        stmts.push({ sql: "INSERT OR IGNORE INTO measurement_templates (name, unit, sort) VALUES (?, ?, ?)", args: [name, unit, i] }),
      );
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) stmts.push({ sql: "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", args: [k, v] });
    await c.batch(stmts, "write");
  })().catch((e) => {
    ready = undefined; // yritetään uudelleen seuraavalla pyynnöllä
    throw e;
  });
  return ready;
}

export type SqlParam = string | number | null | bigint;

/** Kyselyrajapinta, jota käytetään sekä suoraan että transaktion sisällä. */
export type Db = {
  all<T>(sql: string, ...params: SqlParam[]): Promise<T[]>;
  get<T>(sql: string, ...params: SqlParam[]): Promise<T | undefined>;
  run(sql: string, ...params: SqlParam[]): Promise<{ lastInsertRowid: number; changes: number }>;
};

function executor(exec: (stmt: InStatement) => ReturnType<Client["execute"]>): Db {
  const q = (sql: string, params: SqlParam[]) => exec({ sql, args: params });
  return {
    async all<T>(sql: string, ...params: SqlParam[]) {
      return (await q(sql, params)).rows as unknown as T[];
    },
    async get<T>(sql: string, ...params: SqlParam[]) {
      return (await q(sql, params)).rows[0] as unknown as T | undefined;
    },
    async run(sql: string, ...params: SqlParam[]) {
      const r = await q(sql, params);
      return { lastInsertRowid: Number(r.lastInsertRowid ?? 0), changes: r.rowsAffected };
    },
  };
}

const direct = executor(async (stmt) => {
  await init();
  return getClient().execute(stmt);
});

export const all = direct.all;
export const get = direct.get;
export const run = direct.run;

/** Suorittaa funktion yhdessä kirjoitustransaktiossa. */
export async function tx<T>(fn: (t: Db) => Promise<T>): Promise<T> {
  await init();
  const t: Transaction = await getClient().transaction("write");
  try {
    const result = await fn(executor((stmt) => t.execute(stmt)));
    await t.commit();
    return result;
  } catch (e) {
    await t.rollback().catch(() => {});
    throw e;
  } finally {
    t.close();
  }
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await all<{ key: string; value: string | null }>("SELECT key, value FROM settings");
  return Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
}
