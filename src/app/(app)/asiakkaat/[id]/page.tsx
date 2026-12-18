import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer, listEngines, listServices } from "@/lib/queries";
import { ServiceTable } from "@/components/ServiceTable";
import { formatDate } from "@/lib/domain";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const c = await getCustomer(id);
  if (!c) notFound();
  const engines = await listEngines(undefined, id);
  const services = await listServices({ customerId: id });
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{c.name}</h1>
          {c.team && <div className="sub">{c.team}</div>}
        </div>
        <div className="row">
          <Link href={`/asiakkaat/${id}/muokkaa`} className="btn">Muokkaa</Link>
          <Link href={`/moottorit/uusi?customerId=${id}`} className="btn primary">+ Lisää moottori</Link>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h2>Yhteystiedot</h2>
          <dl className="kv">
            <dt>Puhelin</dt><dd>{c.phone ? <a href={`tel:${c.phone}`}>{c.phone}</a> : "–"}</dd>
            <dt>Sähköposti</dt><dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : "–"}</dd>
            <dt>Y-tunnus</dt><dd>{c.business_id ?? "–"}</dd>
            <dt>Osoite</dt><dd className="pre">{c.address ?? "–"}</dd>
          </dl>
          {c.notes && <p className="pre muted small" style={{ marginTop: 12 }}>{c.notes}</p>}
        </section>
        <section className="card">
          <h2>Moottorit</h2>
          {engines.length === 0 ? (
            <p className="empty">Ei moottoreita.</p>
          ) : (
            <table>
              <tbody>
                {engines.map((e) => (
                  <tr key={e.id}>
                    <td><Link href={`/moottorit/${e.id}`}><strong>{e.model}</strong></Link></td>
                    <td className="mono">{e.serial_number}</td>
                    <td className="muted small">{e.last_service_date ? `huollettu ${formatDate(e.last_service_date)}` : "ei huoltoja"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Huoltohistoria</h2>
        <ServiceTable rows={services} showBilling />
      </section>
    </>
  );
}
