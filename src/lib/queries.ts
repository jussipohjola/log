import "server-only";
import { all, get, getSettings } from "./db";
import { RESETS_FULL, RESETS_TOP_END, type Customer, type Engine, type Part, type Service, type ServiceLine } from "./domain";

export type ServiceRow = Service & {
  model: string;
  serial_number: string;
  customer_id: number | null;
  customer_name: string | null;
  mechanic_name: string | null;
  gross_cents: number;
};

// Laskee laskun loppusumman (sis. ALV) SQL:ssä listanäkymiä varten.
const GROSS_SQL = `COALESCE((SELECT SUM(ROUND(l.quantity * l.unit_price_cents * (1 - l.discount_percent / 100.0)) * (1 + l.vat_percent / 100.0))
  FROM service_lines l WHERE l.service_id = s.id), 0)`;

const SERVICE_SELECT = `
  SELECT s.*, e.model, e.serial_number, e.customer_id, c.name AS customer_name, u.name AS mechanic_name,
    ${GROSS_SQL} AS gross_cents
  FROM services s
  JOIN engines e ON e.id = s.engine_id
  LEFT JOIN customers c ON c.id = e.customer_id
  LEFT JOIN users u ON u.id = s.mechanic_id`;

export async function listServices(opts: { status?: string; q?: string; engineId?: number; customerId?: number; billing?: string; limit?: number } = {}) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.status === "avoimet") where.push("s.status IN ('vastaanotettu','tyon_alla','odottaa_osia')");
  else if (opts.status) {
    where.push("s.status = ?");
    params.push(opts.status);
  }
  if (opts.engineId) {
    where.push("s.engine_id = ?");
    params.push(opts.engineId);
  }
  if (opts.customerId) {
    where.push("e.customer_id = ?");
    params.push(opts.customerId);
  }
  if (opts.billing === "laskuttamatta") where.push("s.invoice_number IS NULL AND s.status IN ('valmis','luovutettu')");
  if (opts.billing === "avoin") where.push("s.invoice_number IS NOT NULL AND s.paid_date IS NULL");
  if (opts.billing === "maksettu") where.push("s.paid_date IS NOT NULL");
  if (opts.billing === "laskutettu") where.push("s.invoice_number IS NOT NULL");
  if (opts.q) {
    where.push("(e.serial_number LIKE ? OR c.name LIKE ? OR c.team LIKE ? OR e.model LIKE ? OR CAST(s.invoice_number AS TEXT) = ?)");
    const like = `%${opts.q}%`;
    params.push(like, like, like, like, opts.q);
  }
  const sql = `${SERVICE_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY s.received_date DESC, s.id DESC ${opts.limit ? `LIMIT ${Number(opts.limit)}` : ""}`;
  return all<ServiceRow>(sql, ...params);
}

export async function getService(id: number) {
  return get<ServiceRow>(`${SERVICE_SELECT} WHERE s.id = ?`, id);
}

export async function serviceActions(serviceId: number) {
  return all<{ id: number; name: string; notes: string | null }>("SELECT * FROM service_actions WHERE service_id = ? ORDER BY id", serviceId);
}

export async function serviceMeasurements(serviceId: number) {
  return all<{ id: number; name: string; value: number; unit: string | null }>(
    "SELECT * FROM measurements WHERE service_id = ? ORDER BY id",
    serviceId,
  );
}

export async function serviceLines(serviceId: number) {
  return all<ServiceLine>(
    "SELECT * FROM service_lines WHERE service_id = ? ORDER BY CASE kind WHEN 'tyo' THEN 0 WHEN 'osa' THEN 1 ELSE 2 END, id",
    serviceId,
  );
}

export async function actionTemplates() {
  return all<{ id: number; name: string }>("SELECT id, name FROM action_templates ORDER BY sort, name");
}

export async function measurementTemplates() {
  return all<{ id: number; name: string; unit: string | null }>("SELECT id, name, unit FROM measurement_templates ORDER BY sort, name");
}

export type EngineRow = Engine & {
  customer_name: string | null;
  customer_team: string | null;
  service_count: number;
  last_service_date: string | null;
  latest_hours: number | null;
};

const ENGINE_SELECT = `
  SELECT e.*, c.name AS customer_name, c.team AS customer_team,
    (SELECT COUNT(*) FROM services s WHERE s.engine_id = e.id) AS service_count,
    (SELECT MAX(received_date) FROM services s WHERE s.engine_id = e.id) AS last_service_date,
    (SELECT MAX(hours_reading) FROM services s WHERE s.engine_id = e.id) AS latest_hours
  FROM engines e LEFT JOIN customers c ON c.id = e.customer_id`;

export async function listEngines(q?: string, customerId?: number) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q) {
    const like = `%${q}%`;
    where.push("(e.serial_number LIKE ? OR e.model LIKE ? OR e.seal_number LIKE ? OR c.name LIKE ? OR c.team LIKE ?)");
    params.push(like, like, like, like, like);
  }
  if (customerId) {
    where.push("e.customer_id = ?");
    params.push(customerId);
  }
  return all<EngineRow>(`${ENGINE_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY c.name, e.serial_number`, ...params);
}

export async function getEngine(id: number) {
  return get<EngineRow>(`${ENGINE_SELECT} WHERE e.id = ?`, id);
}

export type HoursStatus = {
  latest: number | null;
  sinceTopEnd: number | null;
  sinceFull: number | null;
  topEndInterval: number;
  fullInterval: number;
};

/** Tunnit edellisestä yläpään huollosta ja täyshuollosta. */
export async function engineHours(engineId: number): Promise<HoursStatus> {
  const s = await getSettings();
  const latest = (await get<{ h: number | null }>("SELECT MAX(hours_reading) AS h FROM services WHERE engine_id = ?", engineId))?.h ?? null;
  const lastWith = async (types: string[]) =>
    (await get<{ h: number | null }>(
      `SELECT hours_reading AS h FROM services WHERE engine_id = ? AND hours_reading IS NOT NULL
       AND status IN ('valmis','luovutettu') AND service_type IN (${types.map(() => "?").join(",")})
       ORDER BY hours_reading DESC LIMIT 1`,
      engineId,
      ...types,
    ))?.h ?? null;
  const top = await lastWith(RESETS_TOP_END);
  const full = await lastWith(RESETS_FULL);
  return {
    latest,
    sinceTopEnd: latest != null && top != null ? latest - top : null,
    sinceFull: latest != null && full != null ? latest - full : null,
    topEndInterval: Number(s.interval_top_end_hours) || 10,
    fullInterval: Number(s.interval_full_hours) || 25,
  };
}

export async function engineMeasurementHistory(engineId: number) {
  return all<{ service_id: number; received_date: string; hours_reading: number | null; name: string; value: number; unit: string | null }>(
    `SELECT s.id AS service_id, s.received_date, s.hours_reading, m.name, m.value, m.unit
     FROM measurements m JOIN services s ON s.id = m.service_id
     WHERE s.engine_id = ? ORDER BY s.received_date, s.id, m.id`,
    engineId,
  );
}

export async function listCustomers(q?: string) {
  const params: string[] = [];
  let where = "";
  if (q) {
    const like = `%${q}%`;
    where = "WHERE c.name LIKE ? OR c.team LIKE ? OR c.email LIKE ? OR c.phone LIKE ?";
    params.push(like, like, like, like);
  }
  return all<Customer & { engine_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM engines e WHERE e.customer_id = c.id) AS engine_count
     FROM customers c ${where} ORDER BY c.name`,
    ...params,
  );
}

export async function getCustomer(id: number) {
  return get<Customer>("SELECT * FROM customers WHERE id = ?", id);
}

export async function listParts(q?: string, includeInactive = false) {
  const where: string[] = [];
  const params: string[] = [];
  if (!includeInactive) where.push("active = 1");
  if (q) {
    where.push("(name LIKE ? OR part_number LIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  return all<Part>(`SELECT * FROM parts ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY name`, ...params);
}

export async function listUsers() {
  return all<{ id: number; username: string; name: string; role: string; active: number }>(
    "SELECT id, username, name, role, active FROM users ORDER BY active DESC, name",
  );
}

export async function dashboardCounts() {
  const one = async (sql: string) => (await get<{ n: number }>(sql))?.n ?? 0;
  const [open, waitingParts, ready, unbilled, unpaid, engines] = await Promise.all([
    one("SELECT COUNT(*) AS n FROM services WHERE status IN ('vastaanotettu','tyon_alla','odottaa_osia')"),
    one("SELECT COUNT(*) AS n FROM services WHERE status = 'odottaa_osia'"),
    one("SELECT COUNT(*) AS n FROM services WHERE status = 'valmis'"),
    one("SELECT COUNT(*) AS n FROM services WHERE invoice_number IS NULL AND status IN ('valmis','luovutettu')"),
    one("SELECT COUNT(*) AS n FROM services WHERE invoice_number IS NOT NULL AND paid_date IS NULL"),
    one("SELECT COUNT(*) AS n FROM engines"),
  ]);
  return { open, waitingParts, ready, unbilled, unpaid, engines };
}
