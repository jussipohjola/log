import Link from "next/link";
import { notFound } from "next/navigation";
import { engineHours, engineMeasurementHistory, getEngine, listServices } from "@/lib/queries";
import { ServiceTable } from "@/components/ServiceTable";
import { HoursMeter } from "@/components/HoursMeter";
import { formatDate, formatNumber } from "@/lib/domain";

export default async function EnginePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const e = await getEngine(id);
  if (!e) notFound();
  const services = await listServices({ engineId: id });
  const hours = await engineHours(id);
  const history = await engineMeasurementHistory(id);

  // Mittaushistoria taulukoksi: rivit = huollot, sarakkeet = mittaukset.
  const names = [...new Set(history.map((h) => h.name))];
  const units = Object.fromEntries(history.map((h) => [h.name, h.unit]));
  const bySvc = new Map<number, { date: string; hours: number | null; values: Record<string, number> }>();
  for (const h of history) {
    const row = bySvc.get(h.service_id) ?? { date: h.received_date, hours: h.hours_reading, values: {} };
    row.values[h.name] = h.value;
    bySvc.set(h.service_id, row);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{e.make} {e.model} <span className="mono">#{e.serial_number}</span></h1>
          <div className="sub">
            {e.customer_id ? <Link href={`/asiakkaat/${e.customer_id}`}>{e.customer_name}</Link> : "Ei asiakasta"}
            {e.customer_team ? ` · ${e.customer_team}` : ""}
          </div>
        </div>
        <div className="row">
          <Link href={`/moottorit/${id}/muokkaa`} className="btn">Muokkaa</Link>
          <Link href={`/huollot/uusi?engineId=${id}`} className="btn primary">+ Uusi huolto</Link>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h2>Tiedot</h2>
          <dl className="kv">
            <dt>Malli</dt><dd>{e.make} {e.model}</dd>
            <dt>Sarjanumero</dt><dd className="mono">{e.serial_number}</dd>
            <dt>Sinetti</dt><dd className="mono">{e.seal_number ?? "–"}</dd>
            <dt>Ajotunnit</dt><dd>{hours.latest != null ? `${formatNumber(hours.latest, 1)} h` : "–"}</dd>
            <dt>Huoltoja</dt><dd>{e.service_count}</dd>
          </dl>
          {e.notes && <p className="pre muted small" style={{ marginTop: 12 }}>{e.notes}</p>}
        </section>
        <section className="card stack">
          <h2>Huoltovälit</h2>
          <HoursMeter label="Yläpää" since={hours.sinceTopEnd} interval={hours.topEndInterval} />
          <HoursMeter label="Täyshuolto" since={hours.sinceFull} interval={hours.fullInterval} />
          <p className="muted small">Lasketaan viimeisimmästä tuntilukemasta. Huoltovälit muutetaan Asetuksista.</p>
        </section>
      </div>

      <section className="card">
        <h2>Huoltohistoria</h2>
        <ServiceTable rows={services} showEngine={false} showBilling />
      </section>

      {names.length > 0 && (
        <section className="card">
          <h2>Mittaushistoria</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Päivä</th>
                  <th className="num">Tunnit</th>
                  {names.map((n) => <th key={n} className="num">{n}{units[n] ? ` (${units[n]})` : ""}</th>)}
                </tr>
              </thead>
              <tbody>
                {[...bySvc.entries()].map(([sid, r]) => (
                  <tr key={sid}>
                    <td><Link href={`/huollot/${sid}`}>{formatDate(r.date)}</Link></td>
                    <td className="num">{r.hours != null ? formatNumber(r.hours, 1) : "–"}</td>
                    {names.map((n) => <td key={n} className="num">{r.values[n] != null ? formatNumber(r.values[n], 3) : "–"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
