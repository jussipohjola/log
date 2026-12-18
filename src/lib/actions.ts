"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { get, getSettings, run, tx, type Db } from "./db";
import { hashPassword, requireAdmin, requireUser } from "./auth";
import { addDaysIso, finnishReference, parseDecimal, parseEurToCents, todayIso, type Part } from "./domain";

// ---------- apurit ----------

/**
 * Käärii palvelintoiminnon: virheilmoitus näytetään käyttäjälle palaamalla
 * edelliselle sivulle (?virhe=...), koska tuotannossa Next piilottaa virheviestit.
 */
function safe(fn: (form: FormData) => Promise<void>) {
  return async (form: FormData): Promise<void> => {
    try {
      await fn(form);
    } catch (e) {
      unstable_rethrow(e);
      const msg = e instanceof Error ? e.message : "Tuntematon virhe";
      const ref = (await headers()).get("referer");
      const url = new URL(ref ?? "/", "http://x");
      url.searchParams.set("virhe", msg);
      redirect(url.pathname + url.search);
    }
  };
}

const str = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const reqStr = (f: FormData, k: string, label: string) => {
  const v = str(f, k);
  if (!v) throw new Error(`${label} on pakollinen.`);
  return v;
};
const int = (f: FormData, k: string) => {
  const v = Number(f.get(k));
  return Number.isInteger(v) && v > 0 ? v : null;
};
const safePath = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") ? p : null);

async function assertNotInvoiced(serviceId: number) {
  const s = await get<{ invoice_number: number | null }>("SELECT invoice_number FROM services WHERE id = ?", serviceId);
  if (s?.invoice_number) throw new Error("Huolto on jo laskutettu. Peru laskutus ennen rivien muokkaamista.");
}

/** Poistaa huollon ja sen alirivit (vierasavaimiin ei luoteta etätietokannassa). */
async function deleteServiceRows(t: Db, serviceId: number) {
  await t.run("DELETE FROM service_lines WHERE service_id = ?", serviceId);
  await t.run("DELETE FROM service_actions WHERE service_id = ?", serviceId);
  await t.run("DELETE FROM measurements WHERE service_id = ?", serviceId);
  await t.run("DELETE FROM services WHERE id = ?", serviceId);
}

// ---------- asiakkaat ----------
async function _saveCustomer(form: FormData) {
  await requireUser();
  const id = int(form, "id");
  const vals = [
    reqStr(form, "name", "Nimi"),
    str(form, "team"),
    str(form, "business_id"),
    str(form, "email"),
    str(form, "phone"),
    str(form, "address"),
    str(form, "notes"),
  ];
  let customerId = id;
  if (id) {
    await run("UPDATE customers SET name=?, team=?, business_id=?, email=?, phone=?, address=?, notes=? WHERE id=?", ...vals, id);
  } else {
    customerId = (await run("INSERT INTO customers (name, team, business_id, email, phone, address, notes) VALUES (?,?,?,?,?,?,?)", ...vals)).lastInsertRowid;
  }
  revalidatePath("/asiakkaat");
  const back = safePath(str(form, "returnTo"));
  redirect(back ? `${back}${back.includes("?") ? "&" : "?"}customerId=${customerId}` : `/asiakkaat/${customerId}`);
}

async function _deleteCustomer(form: FormData) {
  await requireAdmin();
  const id = int(form, "id");
  if (id) {
    await tx(async (t) => {
      await t.run("UPDATE engines SET customer_id = NULL WHERE customer_id = ?", id);
      await t.run("DELETE FROM customers WHERE id = ?", id);
    });
  }
  revalidatePath("/asiakkaat");
  redirect("/asiakkaat");
}

// ---------- moottorit ----------
async function _saveEngine(form: FormData) {
  await requireUser();
  const id = int(form, "id");
  const vals = [
    int(form, "customer_id"),
    str(form, "make") ?? "IAME",
    reqStr(form, "model", "Malli"),
    reqStr(form, "serial_number", "Sarjanumero"),
    str(form, "seal_number"),
    str(form, "notes"),
  ];
  let engineId = id;
  if (id) {
    await run("UPDATE engines SET customer_id=?, make=?, model=?, serial_number=?, seal_number=?, notes=? WHERE id=?", ...vals, id);
  } else {
    engineId = (await run("INSERT INTO engines (customer_id, make, model, serial_number, seal_number, notes) VALUES (?,?,?,?,?,?)", ...vals)).lastInsertRowid;
  }
  revalidatePath("/moottorit");
  redirect(form.get("then") === "service" ? `/huollot/uusi?engineId=${engineId}` : `/moottorit/${engineId}`);
}

async function _deleteEngine(form: FormData) {
  await requireAdmin();
  const id = int(form, "id");
  if (id) {
    const invoiced = await get("SELECT 1 FROM services WHERE engine_id = ? AND invoice_number IS NOT NULL LIMIT 1", id);
    if (invoiced) throw new Error("Moottorilla on laskutettuja huoltoja, joten sitä ei voi poistaa (laskut on säilytettävä kirjanpitoa varten).");
    await tx(async (t) => {
      const services = await t.all<{ id: number }>("SELECT id FROM services WHERE engine_id = ?", id);
      for (const s of services) await deleteServiceRows(t, Number(s.id));
      await t.run("DELETE FROM engines WHERE id = ?", id);
    });
  }
  revalidatePath("/moottorit");
  redirect("/moottorit");
}

// ---------- huollot ----------
async function _createService(form: FormData) {
  const user = await requireUser();
  const engineId = int(form, "engine_id");
  if (!engineId) throw new Error("Valitse moottori.");
  const s = await getSettings();
  const serviceId = await tx(async (t) => {
    const id = (
      await t.run(
        `INSERT INTO services (engine_id, service_type, status, received_date, hours_reading, mechanic_id, customer_request)
         VALUES (?, ?, 'vastaanotettu', ?, ?, ?, ?)`,
        engineId,
        reqStr(form, "service_type", "Huollon tyyppi"),
        str(form, "received_date") ?? todayIso(),
        parseDecimal(str(form, "hours_reading")),
        int(form, "mechanic_id") ?? user.id,
        str(form, "customer_request"),
      )
    ).lastInsertRowid;
    // Lisätään oletuksena työrivi tuntihinnalla, jotta laskutus ei unohdu.
    await t.run(
      "INSERT INTO service_lines (service_id, kind, description, quantity, unit, unit_price_cents, vat_percent) VALUES (?, 'tyo', ?, 0, 'h', ?, ?)",
      id,
      "Huoltotyö",
      Number(s.labor_rate_cents) || 0,
      Number(s.vat_percent) || 25.5,
    );
    return id;
  });
  revalidatePath("/huollot");
  redirect(`/huollot/${serviceId}`);
}

async function _updateService(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  const status = reqStr(form, "status", "Tila");
  let completed = str(form, "completed_date");
  if (!completed && (status === "valmis" || status === "luovutettu")) completed = todayIso();
  await run(
    `UPDATE services SET service_type=?, status=?, received_date=?, completed_date=?, hours_reading=?, mechanic_id=?,
       customer_request=?, findings=?, recommendations=?, seal_number_out=? WHERE id=?`,
    reqStr(form, "service_type", "Huollon tyyppi"),
    status,
    reqStr(form, "received_date", "Vastaanottopäivä"),
    completed,
    parseDecimal(str(form, "hours_reading")),
    int(form, "mechanic_id"),
    str(form, "customer_request"),
    str(form, "findings"),
    str(form, "recommendations"),
    str(form, "seal_number_out"),
    id,
  );
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}?tallennettu=1`);
}

async function _quickStatus(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  const status = reqStr(form, "status", "Tila");
  const done = status === "valmis" || status === "luovutettu";
  await run(
    "UPDATE services SET status = ?, completed_date = CASE WHEN ? AND completed_date IS NULL THEN ? ELSE completed_date END WHERE id = ?",
    status,
    done ? 1 : 0,
    todayIso(),
    id,
  );
  revalidatePath(`/huollot/${id}`);
}

async function _deleteService(form: FormData) {
  await requireAdmin();
  const id = int(form, "id")!;
  const s = await get<{ engine_id: number; invoice_number: number | null }>("SELECT engine_id, invoice_number FROM services WHERE id = ?", id);
  if (!s) redirect("/huollot");
  if (s.invoice_number) throw new Error("Laskutettua huoltoa ei voi poistaa.");
  await tx(async (t) => {
    await restoreStockForService(t, id);
    await deleteServiceRows(t, id);
  });
  revalidatePath("/huollot");
  redirect(`/moottorit/${s.engine_id}`);
}

/** Tallentaa tehdyt toimenpiteet: valintaruudut + vapaa teksti. */
async function _saveActions(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  const checked = form.getAll("action").map(String).filter(Boolean);
  const custom = (str(form, "custom") ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  await tx(async (t) => {
    await t.run("DELETE FROM service_actions WHERE service_id = ?", id);
    for (const name of [...checked, ...custom]) {
      await t.run("INSERT INTO service_actions (service_id, name, notes) VALUES (?, ?, ?)", id, name, str(form, `note:${name}`));
    }
  });
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}?tallennettu=1#toimenpiteet`);
}

/** Tallentaa mittaukset: kentät "m:<nimi>" + vapaa lisämittaus. */
async function _saveMeasurements(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  await tx(async (t) => {
    await t.run("DELETE FROM measurements WHERE service_id = ?", id);
    for (const [k, v] of form.entries()) {
      if (!k.startsWith("m:")) continue;
      const value = parseDecimal(String(v));
      if (value == null) continue;
      const name = k.slice(2);
      await t.run("INSERT INTO measurements (service_id, name, value, unit) VALUES (?, ?, ?, ?)", id, name, value, str(form, `u:${name}`));
    }
    const extraName = str(form, "extra_name");
    const extraValue = parseDecimal(str(form, "extra_value"));
    if (extraName && extraValue != null) {
      await t.run("INSERT INTO measurements (service_id, name, value, unit) VALUES (?, ?, ?, ?)", id, extraName, extraValue, str(form, "extra_unit"));
    }
  });
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}?tallennettu=1#mittaukset`);
}

// ---------- laskurivit ----------
async function _addPartLine(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  await assertNotInvoiced(id);
  const partId = int(form, "part_id");
  const qty = parseDecimal(str(form, "quantity")) ?? 1;
  const s = await getSettings();
  await tx(async (t) => {
    if (partId) {
      const p = await t.get<Part>("SELECT * FROM parts WHERE id = ?", partId);
      if (!p) throw new Error("Varaosaa ei löytynyt.");
      await t.run(
        `INSERT INTO service_lines (service_id, kind, part_id, part_number, description, quantity, unit, unit_price_cents, vat_percent)
         VALUES (?, 'osa', ?, ?, ?, ?, 'kpl', ?, ?)`,
        id,
        p.id,
        p.part_number,
        p.name,
        qty,
        p.unit_price_cents,
        p.vat_percent,
      );
      if (p.stock != null) await t.run("UPDATE parts SET stock = stock - ? WHERE id = ?", qty, p.id);
    } else {
      const price = parseEurToCents(str(form, "unit_price") ?? "");
      if (price == null) throw new Error("Anna yksikköhinta.");
      await t.run(
        `INSERT INTO service_lines (service_id, kind, part_number, description, quantity, unit, unit_price_cents, vat_percent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        str(form, "kind") === "muu" ? "muu" : "osa",
        str(form, "part_number"),
        reqStr(form, "description", "Kuvaus"),
        qty,
        str(form, "unit") ?? "kpl",
        price,
        Number(s.vat_percent) || 25.5,
      );
    }
  });
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}#laskutus`);
}

/** Päivittää rivin määrän, hinnan ja alennuksen. */
async function _updateLine(form: FormData) {
  await requireUser();
  const lineId = int(form, "line_id")!;
  const line = await get<{ service_id: number; part_id: number | null; quantity: number; kind: string }>(
    "SELECT service_id, part_id, quantity, kind FROM service_lines WHERE id = ?",
    lineId,
  );
  if (!line) return;
  await assertNotInvoiced(line.service_id);
  const qty = parseDecimal(str(form, "quantity")) ?? line.quantity;
  const price = parseEurToCents(str(form, "unit_price") ?? "");
  const discount = parseDecimal(str(form, "discount_percent")) ?? 0;
  await tx(async (t) => {
    await t.run(
      "UPDATE service_lines SET quantity = ?, unit_price_cents = COALESCE(?, unit_price_cents), discount_percent = ?, description = COALESCE(?, description) WHERE id = ?",
      qty,
      price,
      Math.min(100, Math.max(0, discount)),
      str(form, "description"),
      lineId,
    );
    if (line.part_id && line.kind === "osa") {
      await t.run("UPDATE parts SET stock = stock - ? WHERE id = ? AND stock IS NOT NULL", qty - line.quantity, line.part_id);
    }
  });
  revalidatePath(`/huollot/${line.service_id}`);
  redirect(`/huollot/${line.service_id}#laskutus`);
}

async function _addLaborLine(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  await assertNotInvoiced(id);
  const s = await getSettings();
  await run(
    "INSERT INTO service_lines (service_id, kind, description, quantity, unit, unit_price_cents, vat_percent) VALUES (?, 'tyo', ?, ?, 'h', ?, ?)",
    id,
    str(form, "description") ?? "Huoltotyö",
    parseDecimal(str(form, "quantity")) ?? 1,
    parseEurToCents(str(form, "unit_price") ?? "") ?? (Number(s.labor_rate_cents) || 0),
    Number(s.vat_percent) || 25.5,
  );
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}#laskutus`);
}

async function _removeLine(form: FormData) {
  await requireUser();
  const lineId = int(form, "line_id")!;
  const line = await get<{ service_id: number; part_id: number | null; quantity: number }>(
    "SELECT service_id, part_id, quantity FROM service_lines WHERE id = ?",
    lineId,
  );
  if (!line) return;
  await assertNotInvoiced(line.service_id);
  await tx(async (t) => {
    if (line.part_id) await t.run("UPDATE parts SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL", line.quantity, line.part_id);
    await t.run("DELETE FROM service_lines WHERE id = ?", lineId);
  });
  revalidatePath(`/huollot/${line.service_id}`);
  redirect(`/huollot/${line.service_id}#laskutus`);
}

async function restoreStockForService(t: Db, serviceId: number) {
  await t.run(
    `UPDATE parts SET stock = stock + (SELECT COALESCE(SUM(quantity),0) FROM service_lines l WHERE l.part_id = parts.id AND l.service_id = ?)
     WHERE stock IS NOT NULL AND id IN (SELECT part_id FROM service_lines WHERE service_id = ? AND part_id IS NOT NULL)`,
    serviceId,
    serviceId,
  );
}

// ---------- laskutus ----------
async function _issueInvoice(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  await tx(async (t) => {
    const s = await t.get<{ invoice_number: number | null }>("SELECT invoice_number FROM services WHERE id = ?", id);
    if (!s || s.invoice_number) return;
    const lines = Number((await t.get<{ n: number }>("SELECT COUNT(*) AS n FROM service_lines WHERE service_id = ? AND quantity <> 0", id))?.n ?? 0);
    if (lines === 0) throw new Error("Laskulla ei ole yhtään riviä.");
    // Poistetaan nollamääräiset rivit (esim. käyttämätön työrivi).
    await t.run("DELETE FROM service_lines WHERE service_id = ? AND quantity = 0", id);
    const settingRows = await t.all<{ key: string; value: string }>(
      "SELECT key, value FROM settings WHERE key IN ('next_invoice_number','payment_terms_days')",
    );
    const settings = Object.fromEntries(settingRows.map((r) => [r.key, r.value]));
    const maxUsed = Number((await t.get<{ n: number | null }>("SELECT MAX(invoice_number) AS n FROM services"))?.n ?? 0);
    const number = Math.max(Number(settings.next_invoice_number) || 1001, maxUsed + 1);
    const date = todayIso();
    await t.run(
      "UPDATE services SET invoice_number = ?, invoice_date = ?, due_date = ?, reference_number = ? WHERE id = ?",
      number,
      date,
      addDaysIso(date, Number(settings.payment_terms_days) || 14),
      finnishReference(number),
      id,
    );
    await t.run("UPDATE settings SET value = ? WHERE key = 'next_invoice_number'", String(number + 1));
  });
  revalidatePath(`/huollot/${id}`);
  revalidatePath("/laskutus");
  redirect(`/huollot/${id}#laskutus`);
}

async function _cancelInvoice(form: FormData) {
  await requireAdmin();
  const id = int(form, "id")!;
  await run("UPDATE services SET invoice_number = NULL, invoice_date = NULL, due_date = NULL, reference_number = NULL, paid_date = NULL WHERE id = ?", id);
  revalidatePath(`/huollot/${id}`);
  redirect(`/huollot/${id}#laskutus`);
}

async function _setPaid(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  const paid = form.get("paid") === "1";
  await run("UPDATE services SET paid_date = ? WHERE id = ? AND invoice_number IS NOT NULL", paid ? (str(form, "paid_date") ?? todayIso()) : null, id);
  revalidatePath(`/huollot/${id}`);
  revalidatePath("/laskutus");
  redirect(safePath(str(form, "returnTo")) ?? `/huollot/${id}#laskutus`);
}

// ---------- varaosaluettelo ----------
async function _savePart(form: FormData) {
  await requireUser();
  const id = int(form, "id");
  const s = await getSettings();
  const stockRaw = str(form, "stock");
  const vals = [
    str(form, "part_number"),
    reqStr(form, "name", "Nimi"),
    parseEurToCents(str(form, "unit_price") ?? "") ?? 0,
    parseDecimal(str(form, "vat_percent")) ?? (Number(s.vat_percent) || 25.5),
    stockRaw == null ? null : Math.round(parseDecimal(stockRaw) ?? 0),
  ];
  if (id) await run("UPDATE parts SET part_number=?, name=?, unit_price_cents=?, vat_percent=?, stock=? WHERE id=?", ...vals, id);
  else await run("INSERT INTO parts (part_number, name, unit_price_cents, vat_percent, stock) VALUES (?,?,?,?,?)", ...vals);
  revalidatePath("/varaosat");
  redirect("/varaosat");
}

async function _togglePart(form: FormData) {
  await requireUser();
  const id = int(form, "id")!;
  await run("UPDATE parts SET active = 1 - active WHERE id = ?", id);
  revalidatePath("/varaosat");
  redirect("/varaosat?kaikki=1");
}

// ---------- asetukset ----------
const SETTING_KEYS = [
  "company_name",
  "company_business_id",
  "company_address",
  "company_email",
  "company_phone",
  "company_iban",
  "company_bic",
  "payment_terms_days",
  "interval_top_end_hours",
  "interval_full_hours",
  "next_invoice_number",
];

async function _saveSettings(form: FormData) {
  await requireAdmin();
  await tx(async (t) => {
    for (const k of SETTING_KEYS) {
      if (form.has(k)) await t.run("UPDATE settings SET value = ? WHERE key = ?", str(form, k) ?? "", k);
    }
    const rate = parseEurToCents(str(form, "labor_rate") ?? "");
    if (rate != null) await t.run("UPDATE settings SET value = ? WHERE key = 'labor_rate_cents'", String(rate));
    const vat = parseDecimal(str(form, "vat_percent"));
    if (vat != null) await t.run("UPDATE settings SET value = ? WHERE key = 'vat_percent'", String(vat));
  });
  revalidatePath("/asetukset");
  redirect("/asetukset?tallennettu=1");
}

async function _addTemplate(form: FormData) {
  await requireAdmin();
  const kind = str(form, "kind");
  const name = reqStr(form, "name", "Nimi");
  if (kind === "action")
    await run("INSERT OR IGNORE INTO action_templates (name, sort) VALUES (?, (SELECT COALESCE(MAX(sort),0)+1 FROM action_templates))", name);
  else
    await run(
      "INSERT OR IGNORE INTO measurement_templates (name, unit, sort) VALUES (?, ?, (SELECT COALESCE(MAX(sort),0)+1 FROM measurement_templates))",
      name,
      str(form, "unit"),
    );
  revalidatePath("/asetukset");
  redirect("/asetukset#pohjat");
}

async function _removeTemplate(form: FormData) {
  await requireAdmin();
  const id = int(form, "tid")!;
  if (str(form, "kind") === "action") await run("DELETE FROM action_templates WHERE id = ?", id);
  else await run("DELETE FROM measurement_templates WHERE id = ?", id);
  revalidatePath("/asetukset");
  redirect("/asetukset#pohjat");
}

async function _saveUser(form: FormData) {
  const admin = await requireAdmin();
  const id = int(form, "id");
  const password = str(form, "password");
  const role = str(form, "role") === "admin" ? "admin" : "mekaanikko";
  if (password && password.length < 8) throw new Error("Salasanan on oltava vähintään 8 merkkiä.");
  if (id) {
    const active = form.get("active") === "1" ? 1 : 0;
    if (id === admin.id && (role !== "admin" || !active)) throw new Error("Et voi poistaa omia pääkäyttäjäoikeuksiasi.");
    await run("UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?", reqStr(form, "name", "Nimi"), role, active, id);
    if (password) {
      await run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(password), id);
      if (id !== admin.id) await run("DELETE FROM sessions WHERE user_id = ?", id);
    }
    if (!active) await run("DELETE FROM sessions WHERE user_id = ?", id);
  } else {
    if (!password) throw new Error("Anna uudelle käyttäjälle salasana.");
    const username = reqStr(form, "username", "Käyttäjätunnus");
    if (await get("SELECT 1 FROM users WHERE username = ?", username)) throw new Error("Käyttäjätunnus on jo käytössä.");
    await run(
      "INSERT INTO users (username, name, password_hash, role) VALUES (?, ?, ?, ?)",
      username,
      reqStr(form, "name", "Nimi"),
      hashPassword(password),
      role,
    );
  }
  revalidatePath("/asetukset");
  redirect("/asetukset?tallennettu=1#kayttajat");
}

// ---------- julkiset toiminnot ----------
export const saveCustomer = safe(_saveCustomer);
export const deleteCustomer = safe(_deleteCustomer);
export const saveEngine = safe(_saveEngine);
export const deleteEngine = safe(_deleteEngine);
export const createService = safe(_createService);
export const updateService = safe(_updateService);
export const quickStatus = safe(_quickStatus);
export const deleteService = safe(_deleteService);
export const saveActions = safe(_saveActions);
export const saveMeasurements = safe(_saveMeasurements);
export const addPartLine = safe(_addPartLine);
export const updateLine = safe(_updateLine);
export const addLaborLine = safe(_addLaborLine);
export const removeLine = safe(_removeLine);
export const issueInvoice = safe(_issueInvoice);
export const cancelInvoice = safe(_cancelInvoice);
export const setPaid = safe(_setPaid);
export const savePart = safe(_savePart);
export const togglePart = safe(_togglePart);
export const saveSettings = safe(_saveSettings);
export const addTemplate = safe(_addTemplate);
export const removeTemplate = safe(_removeTemplate);
export const saveUser = safe(_saveUser);
