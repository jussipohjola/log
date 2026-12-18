import { addTemplate, removeTemplate, saveSettings, saveUser } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import { actionTemplates, listUsers, measurementTemplates } from "@/lib/queries";
import { Field, Select, TextArea } from "@/components/ui";

const eur = (c: string) => (Number(c) / 100).toFixed(2).replace(".", ",");

export default async function SettingsPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  if (!isAdmin) {
    return (
      <>
        <div className="page-head"><h1>Asetukset</h1></div>
        <p className="notice">Asetuksia voi muuttaa vain pääkäyttäjä. Olet kirjautunut käyttäjänä <strong>{user.name}</strong>.</p>
      </>
    );
  }
  const s = await getSettings();
  const users = await listUsers();
  const actions = await actionTemplates();
  const measures = await measurementTemplates();
  return (
    <>
      <div className="page-head"><h1>Asetukset</h1></div>

      <form action={saveSettings} className="card">
        <h2>Yrityksen tiedot (raportit ja laskut)</h2>
        <div className="form-grid">
          <Field label="Yrityksen nimi" name="company_name" defaultValue={s.company_name} />
          <Field label="Y-tunnus" name="company_business_id" defaultValue={s.company_business_id} />
          <Field label="Puhelin" name="company_phone" defaultValue={s.company_phone} />
          <Field label="Sähköposti" name="company_email" defaultValue={s.company_email} />
          <Field label="IBAN" name="company_iban" defaultValue={s.company_iban} />
          <Field label="BIC" name="company_bic" defaultValue={s.company_bic} />
        </div>
        <TextArea label="Osoite" name="company_address" defaultValue={s.company_address} rows={2} />
        <h2 style={{ marginTop: 8 }}>Laskutus</h2>
        <div className="form-grid">
          <Field label="Tuntihinta (alv 0)" name="labor_rate" inputMode="decimal" defaultValue={eur(s.labor_rate_cents)} hint="€" />
          <Field label="ALV %" name="vat_percent" inputMode="decimal" defaultValue={s.vat_percent} />
          <Field label="Maksuaika" name="payment_terms_days" inputMode="numeric" defaultValue={s.payment_terms_days} hint="päivää" />
          <Field label="Seuraava laskunumero" name="next_invoice_number" inputMode="numeric" defaultValue={s.next_invoice_number} />
        </div>
        <h2 style={{ marginTop: 8 }}>Huoltovälit</h2>
        <div className="form-grid">
          <Field label="Yläpään huoltoväli" name="interval_top_end_hours" inputMode="decimal" defaultValue={s.interval_top_end_hours} hint="h" />
          <Field label="Täyshuoltoväli" name="interval_full_hours" inputMode="decimal" defaultValue={s.interval_full_hours} hint="h" />
        </div>
        <button className="btn primary">Tallenna asetukset</button>
      </form>

      <section className="card" id="kayttajat">
        <h2>Käyttäjät</h2>
        <div className="table-wrap">
          <table className="responsive">
            <thead><tr><th>Nimi</th><th>Tunnus</th><th>Rooli</th><th>Tila</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong></td>
                  <td data-label="Tunnus" className="mono">{u.username}</td>
                  <td data-label="Rooli">{u.role === "admin" ? "Pääkäyttäjä" : "Mekaanikko"}</td>
                  <td>{u.active ? <span className="badge valmis">Aktiivinen</span> : <span className="badge">Poistettu käytöstä</span>}</td>
                  <td className="right">
                    <details className="add">
                      <summary className="btn small">Muokkaa</summary>
                      <form action={saveUser} style={{ textAlign: "left", minWidth: 260 }}>
                        <input type="hidden" name="id" value={u.id} />
                        <Field label="Nimi" name="name" defaultValue={u.name} required />
                        <Select label="Rooli" name="role" options={[{ value: "mekaanikko", label: "Mekaanikko" }, { value: "admin", label: "Pääkäyttäjä" }]} defaultValue={u.role} />
                        <Select label="Tila" name="active" options={[{ value: "1", label: "Aktiivinen" }, { value: "0", label: "Poistettu käytöstä" }]} defaultValue={String(u.active)} />
                        <Field label="Uusi salasana" name="password" type="password" hint="(tyhjä = ei muutosta)" />
                        <button className="btn primary">Tallenna</button>
                      </form>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="add" style={{ marginTop: 12 }}>
          <summary className="btn">+ Uusi käyttäjä</summary>
          <form action={saveUser}>
            <div className="form-grid">
              <Field label="Nimi" name="name" required />
              <Field label="Käyttäjätunnus" name="username" required />
              <Field label="Salasana" name="password" type="password" required hint="(väh. 8 merkkiä)" />
              <Select label="Rooli" name="role" options={[{ value: "mekaanikko", label: "Mekaanikko" }, { value: "admin", label: "Pääkäyttäjä" }]} defaultValue="mekaanikko" />
            </div>
            <button className="btn primary">Luo käyttäjä</button>
          </form>
        </details>
      </section>

      <section className="card" id="pohjat">
        <h2>Toimenpide- ja mittauspohjat</h2>
        <div className="grid grid-2">
          <div>
            <h3>Toimenpiteet</h3>
            <table>
              <tbody>
                {actions.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td className="right">
                      <form action={removeTemplate}>
                        <input type="hidden" name="kind" value="action" />
                        <input type="hidden" name="tid" value={a.id} />
                        <button className="btn link" title="Poista">✕</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form action={addTemplate} className="search" style={{ marginTop: 8 }}>
              <input type="hidden" name="kind" value="action" />
              <input type="text" name="name" placeholder="Uusi toimenpide" required aria-label="Uusi toimenpide" />
              <button className="btn">Lisää</button>
            </form>
          </div>
          <div>
            <h3>Mittaukset</h3>
            <table>
              <tbody>
                {measures.map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td className="muted">{m.unit}</td>
                    <td className="right">
                      <form action={removeTemplate}>
                        <input type="hidden" name="kind" value="measurement" />
                        <input type="hidden" name="tid" value={m.id} />
                        <button className="btn link" title="Poista">✕</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form action={addTemplate} className="search" style={{ marginTop: 8 }}>
              <input type="hidden" name="kind" value="measurement" />
              <input type="text" name="name" placeholder="Uusi mittaus" required aria-label="Uusi mittaus" />
              <input type="text" name="unit" placeholder="Yksikkö" aria-label="Yksikkö" style={{ maxWidth: 90 }} />
              <button className="btn">Lisää</button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
