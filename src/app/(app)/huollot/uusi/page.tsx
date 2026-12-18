import Link from "next/link";
import { createService } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { SERVICE_TYPES, todayIso } from "@/lib/domain";
import { getEngine, listEngines, listUsers } from "@/lib/queries";
import { Field, Select, TextArea } from "@/components/ui";
import { SearchForm } from "@/components/SearchForm";

export default async function NewService({ searchParams }: { searchParams: Promise<{ engineId?: string; q?: string }> }) {
  const { engineId, q } = await searchParams;
  const user = await requireUser();
  const engine = engineId ? await getEngine(Number(engineId)) : undefined;

  if (!engine) {
    const engines = q ? await listEngines(q) : (await listEngines()).slice(0, 30);
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Uusi huolto</h1>
            <div className="sub">Valitse huollettava moottori</div>
          </div>
          <Link href="/moottorit/uusi" className="btn">+ Uusi moottori</Link>
        </div>
        <SearchForm q={q} placeholder="Sarjanumero, sinetti tai asiakas…" />
        <div className="card">
          {engines.length === 0 ? (
            <p className="empty">Moottoria ei löytynyt. <Link href="/moottorit/uusi">Lisää uusi moottori</Link></p>
          ) : (
            <table className="responsive">
              <tbody>
                {engines.map((e) => (
                  <tr key={e.id}>
                    <td><Link href={`/huollot/uusi?engineId=${e.id}`} className="cell-link mono"><strong>{e.serial_number}</strong></Link></td>
                    <td>{e.model}</td>
                    <td>{e.customer_name ?? "–"}</td>
                    <td className="right"><Link href={`/huollot/uusi?engineId=${e.id}`} className="btn small">Valitse</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  }

  const users = (await listUsers()).filter((u) => u.active);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Uusi huolto</h1>
          <div className="sub">
            {engine.model} · <span className="mono">{engine.serial_number}</span> · {engine.customer_name ?? "ei asiakasta"}
          </div>
        </div>
      </div>
      <form action={createService} className="card">
        <input type="hidden" name="engine_id" value={engine.id} />
        <div className="form-grid">
          <Select label="Huollon tyyppi" name="service_type" options={SERVICE_TYPES.map((t) => ({ value: t, label: t }))} defaultValue="Yläpään huolto" required />
          <Field label="Vastaanottopäivä" name="received_date" type="date" defaultValue={todayIso()} required />
          <Field label="Ajotunnit (tuntimittari)" name="hours_reading" inputMode="decimal" defaultValue={engine.latest_hours} hint="h" />
          <Select label="Mekaanikko" name="mechanic_id" options={users.map((u) => ({ value: u.id, label: u.name }))} defaultValue={user.id} />
        </div>
        <TextArea label="Asiakkaan toive / vikakuvaus" name="customer_request" rows={3} />
        <div className="actions">
          <button className="btn primary">Aloita huolto</button>
          <Link href={`/moottorit/${engine.id}`} className="btn">Peruuta</Link>
        </div>
      </form>
    </>
  );
}
