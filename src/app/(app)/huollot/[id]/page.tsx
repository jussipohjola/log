import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addLaborLine,
  addPartLine,
  cancelInvoice,
  deleteService,
  issueInvoice,
  quickStatus,
  removeLine,
  saveActions,
  saveMeasurements,
  setPaid,
  updateLine,
  updateService,
} from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import {
  computeTotals,
  formatDate,
  formatEur,
  formatNumber,
  KIND_LABEL,
  lineNetCents,
  SERVICE_TYPES,
  STATUSES,
  todayIso,
} from "@/lib/domain";
import {
  actionTemplates,
  getService,
  listParts,
  listUsers,
  measurementTemplates,
  serviceActions,
  serviceLines,
  serviceMeasurements,
} from "@/lib/queries";
import { Field, InvoiceBadge, Select, StatusBadge, TextArea } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";

const eurInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const s = await getService(id);
  if (!s) notFound();
  const user = await currentUser();
  const isAdmin = user?.role === "admin";
  const settings = await getSettings();

  const actions = await serviceActions(id);
  const templates = await actionTemplates();
  const templateNames = new Set(templates.map((t) => t.name));
  const doneNames = new Set(actions.map((a) => a.name));
  const customActions = actions.filter((a) => !templateNames.has(a.name)).map((a) => a.name);

  const measurements = await serviceMeasurements(id);
  const mTemplates = await measurementTemplates();
  const mByName = new Map(measurements.map((m) => [m.name, m]));
  const extraMeasurements = measurements.filter((m) => !mTemplates.some((t) => t.name === m.name));

  const lines = await serviceLines(id);
  const totals = computeTotals(lines);
  const parts = await listParts();
  const users = await listUsers();
  const locked = s.invoice_number != null;

  return (
    <>
      <div className="page-head">
        <div>
          <div className="row" style={{ marginBottom: 4 }}>
            <StatusBadge status={s.status} />
            <InvoiceBadge invoiceNumber={s.invoice_number} paidDate={s.paid_date} />
          </div>
          <h1>
            {s.service_type} · {formatDate(s.received_date)}
          </h1>
          <div className="sub">
            <Link href={`/moottorit/${s.engine_id}`}>
              {s.model} <span className="mono">#{s.serial_number}</span>
            </Link>
            {" · "}
            {s.customer_id ? <Link href={`/asiakkaat/${s.customer_id}`}>{s.customer_name}</Link> : "ei asiakasta"}
          </div>
        </div>
        <div className="row">
          <a href={`/api/raportti/${id}`} className="btn" target="_blank" rel="noopener">
            Huoltoraportti (PDF)
          </a>
          <a href={`/api/raportti/${id}?hinnat=1`} className="btn" target="_blank" rel="noopener">
            Raportti hinnoin
          </a>
          {locked && (
            <a href={`/api/lasku/${id}`} className="btn primary" target="_blank" rel="noopener">
              Lasku (PDF)
            </a>
          )}
        </div>
      </div>

      {/* Tilan pikavaihto */}
      <form action={quickStatus} className="row" style={{ marginBottom: 16 }}>
        <input type="hidden" name="id" value={id} />
        <span className="muted small">Vaihda tila:</span>
        {STATUSES.map((st) => (
          <button key={st.key} name="status" value={st.key} className={`btn small ${s.status === st.key ? "primary" : ""}`} disabled={s.status === st.key}>
            {st.label}
          </button>
        ))}
      </form>

      {/* Perustiedot */}
      <details className="card" open={!s.findings && actions.length === 0}>
        <summary style={{ cursor: "pointer" }}>
          <h2 style={{ display: "inline" }}>Perustiedot ja havainnot</h2>
        </summary>
        <form action={updateService} style={{ marginTop: 16 }}>
          <input type="hidden" name="id" value={id} />
          <div className="form-grid">
            <Select label="Huollon tyyppi" name="service_type" options={SERVICE_TYPES.map((t) => ({ value: t, label: t }))} defaultValue={s.service_type} required />
            <Select label="Tila" name="status" options={STATUSES.map((t) => ({ value: t.key, label: t.label }))} defaultValue={s.status} required />
            <Field label="Vastaanotettu" name="received_date" type="date" defaultValue={s.received_date} required />
            <Field label="Valmistunut" name="completed_date" type="date" defaultValue={s.completed_date} />
            <Field label="Ajotunnit" name="hours_reading" inputMode="decimal" defaultValue={s.hours_reading != null ? String(s.hours_reading).replace(".", ",") : ""} hint="h" />
            <Select label="Mekaanikko" name="mechanic_id" options={users.map((u) => ({ value: u.id, label: u.name }))} defaultValue={s.mechanic_id} emptyLabel="–" />
            <Field label="Uusi sinetti" name="seal_number_out" defaultValue={s.seal_number_out} />
          </div>
          <TextArea label="Asiakkaan toive / vikakuvaus" name="customer_request" defaultValue={s.customer_request} rows={2} />
          <TextArea label="Havainnot" name="findings" defaultValue={s.findings} rows={4} hint="(näkyy raportissa)" />
          <TextArea label="Suositukset asiakkaalle" name="recommendations" defaultValue={s.recommendations} rows={2} hint="(näkyy raportissa)" />
          <button className="btn primary">Tallenna perustiedot</button>
        </form>
      </details>

      {/* Toimenpiteet */}
      <section className="card" id="toimenpiteet">
        <div className="card-head">
          <h2>Toimenpiteet</h2>
          <span className="muted small">{actions.length} kirjattu</span>
        </div>
        <form action={saveActions}>
          <input type="hidden" name="id" value={id} />
          <div className="checklist">
            {templates.map((t) => (
              <label key={t.id} className="checkbox">
                <input type="checkbox" name="action" value={t.name} defaultChecked={doneNames.has(t.name)} />
                {t.name}
              </label>
            ))}
          </div>
          <TextArea label="Muut toimenpiteet" name="custom" defaultValue={customActions.join("\n")} rows={2} hint="(yksi per rivi)" />
          <button className="btn primary">Tallenna toimenpiteet</button>
        </form>
      </section>

      {/* Mittaukset */}
      <section className="card" id="mittaukset">
        <div className="card-head">
          <h2>Mittaukset</h2>
        </div>
        <form action={saveMeasurements}>
          <input type="hidden" name="id" value={id} />
          <div className="form-grid">
            {[...mTemplates, ...extraMeasurements.map((m, i) => ({ id: -1 - i, name: m.name, unit: m.unit }))].map((t) => (
              <div className="field" key={t.id}>
                <label htmlFor={`m-${t.id}`}>
                  {t.name} {t.unit && <span className="hint">({t.unit})</span>}
                </label>
                <input
                  id={`m-${t.id}`}
                  type="text"
                  inputMode="decimal"
                  name={`m:${t.name}`}
                  defaultValue={mByName.has(t.name) ? String(mByName.get(t.name)!.value).replace(".", ",") : ""}
                />
                <input type="hidden" name={`u:${t.name}`} value={t.unit ?? ""} />
              </div>
            ))}
          </div>
          <details className="add">
            <summary className="btn small">+ Muu mittaus</summary>
            <div className="form-grid">
              <Field label="Mittaus" name="extra_name" />
              <Field label="Arvo" name="extra_value" inputMode="decimal" />
              <Field label="Yksikkö" name="extra_unit" placeholder="mm" />
            </div>
          </details>
          <div className="actions">
            <button className="btn primary">Tallenna mittaukset</button>
          </div>
        </form>
      </section>

      {/* Laskutus */}
      <section className="card" id="laskutus">
        <div className="card-head">
          <h2>Varaosat ja laskutus</h2>
          {locked && (
            <span className="small muted">
              Lasku #{s.invoice_number} · {formatDate(s.invoice_date)} · eräpäivä {formatDate(s.due_date)} · viite {s.reference_number}
            </span>
          )}
        </div>

        {lines.length === 0 ? (
          <p className="empty">Ei laskurivejä.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rivi</th>
                  <th className="num">Määrä</th>
                  <th className="num">À-hinta (alv 0)</th>
                  <th className="num">Ale %</th>
                  <th className="num">Yhteensä (alv 0)</th>
                  {!locked && <th />}
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="muted small">{KIND_LABEL[l.kind]}</span>
                      <div>
                        {l.description}
                        {l.part_number && <span className="muted mono small"> · {l.part_number}</span>}
                      </div>
                    </td>
                    {locked ? (
                      <>
                        <td className="num">{formatNumber(l.quantity)} {l.unit}</td>
                        <td className="num">{formatEur(l.unit_price_cents)}</td>
                        <td className="num">{l.discount_percent ? formatNumber(l.discount_percent) : ""}</td>
                      </>
                    ) : (
                      <>
                        <td className="num">
                          <input form={`line-${l.id}`} name="quantity" defaultValue={String(l.quantity).replace(".", ",")} inputMode="decimal" style={{ width: 72, textAlign: "right" }} aria-label="Määrä" />
                          <span className="muted small"> {l.unit}</span>
                        </td>
                        <td className="num">
                          <input form={`line-${l.id}`} name="unit_price" defaultValue={eurInput(l.unit_price_cents)} inputMode="decimal" style={{ width: 96, textAlign: "right" }} aria-label="Yksikköhinta" />
                        </td>
                        <td className="num">
                          <input form={`line-${l.id}`} name="discount_percent" defaultValue={l.discount_percent ? String(l.discount_percent).replace(".", ",") : ""} inputMode="decimal" style={{ width: 60, textAlign: "right" }} aria-label="Alennus %" />
                        </td>
                      </>
                    )}
                    <td className="num">{formatEur(lineNetCents(l))}</td>
                    {!locked && (
                      <td className="nowrap">
                        <form id={`line-${l.id}`} action={updateLine} style={{ display: "inline" }}>
                          <input type="hidden" name="line_id" value={l.id} />
                          <button className="btn small">Päivitä</button>
                        </form>{" "}
                        <form action={removeLine} style={{ display: "inline" }}>
                          <input type="hidden" name="line_id" value={l.id} />
                          <button className="btn link" aria-label="Poista rivi" title="Poista rivi">✕</button>
                        </form>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="right">Veroton yhteensä</td>
                  <td className="num">{formatEur(totals.netCents)}</td>
                  {!locked && <td />}
                </tr>
                {totals.byVat.map((g) => (
                  <tr key={g.vatPercent}>
                    <td colSpan={4} className="right muted">ALV {formatNumber(g.vatPercent)} %</td>
                    <td className="num muted">{formatEur(g.vatCents)}</td>
                    {!locked && <td />}
                  </tr>
                ))}
                <tr>
                  <td colSpan={4} className="right">Yhteensä</td>
                  <td className="num" style={{ fontSize: "1.1rem" }}>{formatEur(totals.grossCents)}</td>
                  {!locked && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {!locked && (
          <div className="grid grid-2" style={{ marginTop: 16 }}>
            <form action={addPartLine} className="card" style={{ marginBottom: 0, background: "var(--surface-2)" }}>
              <h3>Lisää varaosa luettelosta</h3>
              <input type="hidden" name="id" value={id} />
              <div className="field">
                <label htmlFor="part_id">Varaosa</label>
                <select id="part_id" name="part_id" required defaultValue="">
                  <option value="" disabled>– Valitse –</option>
                  {parts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.part_number ? ` (${p.part_number})` : ""} – {formatEur(p.unit_price_cents)}
                      {p.stock != null ? ` · varastossa ${p.stock}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="row">
                <div style={{ width: 100 }}>
                  <Field label="Määrä" name="quantity" inputMode="decimal" defaultValue="1" />
                </div>
                <button className="btn primary" style={{ marginTop: 10 }}>Lisää</button>
              </div>
              {parts.length === 0 && (
                <p className="small muted">
                  Luettelo on tyhjä. <Link href="/varaosat">Lisää varaosia luetteloon</Link>.
                </p>
              )}
            </form>

            <div className="stack">
              <details className="add card" style={{ marginBottom: 0, background: "var(--surface-2)" }}>
                <summary><h3 style={{ margin: 0 }}>+ Muu osa tai kulu</h3></summary>
                <form action={addPartLine}>
                  <input type="hidden" name="id" value={id} />
                  <div className="form-grid">
                    <Field label="Kuvaus" name="description" required />
                    <Field label="Osanumero" name="part_number" />
                    <Field label="Määrä" name="quantity" inputMode="decimal" defaultValue="1" />
                    <Field label="À-hinta (alv 0)" name="unit_price" inputMode="decimal" required hint="€" />
                    <Select label="Tyyppi" name="kind" options={[{ value: "osa", label: "Varaosa" }, { value: "muu", label: "Muu kulu" }]} defaultValue="osa" />
                  </div>
                  <button className="btn primary">Lisää rivi</button>
                </form>
              </details>
              <details className="add card" style={{ marginBottom: 0, background: "var(--surface-2)" }}>
                <summary><h3 style={{ margin: 0 }}>+ Työrivi</h3></summary>
                <form action={addLaborLine}>
                  <input type="hidden" name="id" value={id} />
                  <div className="form-grid">
                    <Field label="Kuvaus" name="description" defaultValue="Huoltotyö" />
                    <Field label="Tunnit" name="quantity" inputMode="decimal" defaultValue="1" />
                    <Field label="Tuntihinta (alv 0)" name="unit_price" inputMode="decimal" defaultValue={eurInput(Number(settings.labor_rate_cents) || 0)} hint="€" />
                  </div>
                  <button className="btn primary">Lisää työrivi</button>
                </form>
              </details>
            </div>
          </div>
        )}

        <div className="actions" style={{ marginTop: 16 }}>
          {!locked && (
            <form action={issueInvoice}>
              <input type="hidden" name="id" value={id} />
              <ConfirmButton className="btn primary" message="Muodostetaanko lasku? Laskunumero varataan ja rivit lukitaan. Rivit, joiden määrä on 0, poistetaan.">
                Muodosta lasku
              </ConfirmButton>
            </form>
          )}
          {locked && !s.paid_date && (
            <form action={setPaid} className="row">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="paid" value="1" />
              <input type="date" name="paid_date" defaultValue={todayIso()} aria-label="Maksupäivä" style={{ width: "auto" }} />
              <button className="btn primary">Merkitse maksetuksi</button>
            </form>
          )}
          {locked && s.paid_date && (
            <form action={setPaid} className="row">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="paid" value="0" />
              <span className="muted">Maksettu {formatDate(s.paid_date)}</span>
              <button className="btn small">Peru maksumerkintä</button>
            </form>
          )}
          {locked && isAdmin && (
            <form action={cancelInvoice}>
              <input type="hidden" name="id" value={id} />
              <ConfirmButton message="Perutaanko laskutus? Laskunumero vapautuu tältä huollolta ja rivejä voi taas muokata. Jos lasku on jo lähetetty asiakkaalle, tee mieluummin hyvityslasku kirjanpidossa.">
                Peru laskutus
              </ConfirmButton>
            </form>
          )}
        </div>
      </section>

      {isAdmin && !locked && (
        <form action={deleteService}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton message="Poistetaanko tämä huoltokerta kaikkine tietoineen? Varaosat palautetaan varastoon.">Poista huolto</ConfirmButton>
        </form>
      )}
    </>
  );
}
