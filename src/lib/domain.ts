// Yhteiset vakiot, tyypit ja laskentafunktiot (käytettävissä myös asiakaskomponenteissa).

export const ENGINE_MODELS = [
  "X30 Mini",
  "X30 Junior",
  "X30 Senior",
  "X30 Super Shifter",
  "X30 Master",
  "Muu",
] as const;

export const SERVICE_TYPES = [
  "Tarkastus",
  "Yläpään huolto",
  "Täyshuolto",
  "Kaasuttimen huolto",
  "Korjaus",
  "Muu",
] as const;

/** Huoltotyypit, jotka nollaavat yläpään / täyshuollon tuntilaskurin. */
export const RESETS_TOP_END = ["Yläpään huolto", "Täyshuolto"];
export const RESETS_FULL = ["Täyshuolto"];

export const STATUSES = [
  { key: "vastaanotettu", label: "Vastaanotettu" },
  { key: "tyon_alla", label: "Työn alla" },
  { key: "odottaa_osia", label: "Odottaa osia" },
  { key: "valmis", label: "Valmis" },
  { key: "luovutettu", label: "Luovutettu" },
] as const;

export function statusLabel(key: string) {
  return STATUSES.find((s) => s.key === key)?.label ?? key;
}

export type Customer = {
  id: number;
  name: string;
  team: string | null;
  business_id: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
};

export type Engine = {
  id: number;
  customer_id: number | null;
  make: string;
  model: string;
  serial_number: string;
  seal_number: string | null;
  notes: string | null;
};

export type Service = {
  id: number;
  engine_id: number;
  service_type: string;
  status: string;
  received_date: string;
  completed_date: string | null;
  hours_reading: number | null;
  mechanic_id: number | null;
  customer_request: string | null;
  findings: string | null;
  recommendations: string | null;
  seal_number_out: string | null;
  invoice_number: number | null;
  invoice_date: string | null;
  due_date: string | null;
  reference_number: string | null;
  paid_date: string | null;
};

export type ServiceLine = {
  id: number;
  service_id: number;
  kind: "osa" | "tyo" | "muu";
  part_id: number | null;
  part_number: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price_cents: number;
  vat_percent: number;
  discount_percent: number;
};

export type Part = {
  id: number;
  part_number: string | null;
  name: string;
  unit_price_cents: number;
  vat_percent: number;
  stock: number | null;
  active: number;
};

export const KIND_LABEL: Record<ServiceLine["kind"], string> = { osa: "Varaosa", tyo: "Työ", muu: "Muu" };

// ---------- Rahalaskenta (sentteinä) ----------

export function lineNetCents(l: Pick<ServiceLine, "quantity" | "unit_price_cents" | "discount_percent">) {
  return Math.round(l.quantity * l.unit_price_cents * (1 - l.discount_percent / 100));
}

export type Totals = {
  netCents: number;
  vatCents: number;
  grossCents: number;
  byVat: { vatPercent: number; netCents: number; vatCents: number }[];
  partsNetCents: number;
  laborNetCents: number;
  otherNetCents: number;
};

export function computeTotals(lines: ServiceLine[]): Totals {
  const groups = new Map<number, number>();
  let parts = 0,
    labor = 0,
    other = 0;
  for (const l of lines) {
    const net = lineNetCents(l);
    groups.set(l.vat_percent, (groups.get(l.vat_percent) ?? 0) + net);
    if (l.kind === "osa") parts += net;
    else if (l.kind === "tyo") labor += net;
    else other += net;
  }
  const byVat = [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([vatPercent, netCents]) => ({ vatPercent, netCents, vatCents: Math.round((netCents * vatPercent) / 100) }));
  const netCents = byVat.reduce((s, g) => s + g.netCents, 0);
  const vatCents = byVat.reduce((s, g) => s + g.vatCents, 0);
  return { netCents, vatCents, grossCents: netCents + vatCents, byVat, partsNetCents: parts, laborNetCents: labor, otherNetCents: other };
}

export function formatEur(cents: number) {
  return (cents / 100).toLocaleString("fi-FI", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function formatNumber(n: number, digits = 2) {
  return n.toLocaleString("fi-FI", { maximumFractionDigits: digits });
}

/** Jäsentää käyttäjän syöttämän euromäärän ("12,50" tai "12.50") senteiksi. */
export function parseEurToCents(input: string): number | null {
  const s = input.replace(/\s|€/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function parseDecimal(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${Number(d)}.${Number(m)}.${y}`;
}

export function todayIso() {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Suomalainen viitenumero (painot 7-3-1) perusosasta. */
export function finnishReference(base: string | number): string {
  const digits = String(base).replace(/\D/g, "");
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    sum += Number(digits[digits.length - 1 - i]) * weights[i % 3];
  }
  const check = (10 - (sum % 10)) % 10;
  const full = digits + String(check);
  // Ryhmitellään viiden numeron ryhmiin oikealta.
  return full.replace(/\B(?=(\d{5})+(?!\d))/g, " ");
}
