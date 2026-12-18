import Link from "next/link";
import { listEngines } from "@/lib/queries";
import { SearchForm } from "@/components/SearchForm";
import { formatDate, formatNumber } from "@/lib/domain";

export default async function Engines({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const rows = await listEngines(q);
  return (
    <>
      <div className="page-head">
        <h1>Moottorit</h1>
        <Link href="/moottorit/uusi" className="btn primary">+ Uusi moottori</Link>
      </div>
      <SearchForm q={q} placeholder="Sarjanumero, sinetti, malli tai asiakas…" />
      <div className="card">
        {rows.length === 0 ? (
          <p className="empty">
            {q ? "Moottoria ei löytynyt. " : "Ei moottoreita. "}
            <Link href="/moottorit/uusi">Lisää uusi moottori</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table className="responsive">
              <thead>
                <tr><th>Sarjanumero</th><th>Malli</th><th>Asiakas</th><th>Sinetti</th><th className="num">Tunnit</th><th>Viimeisin huolto</th></tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td><Link href={`/moottorit/${e.id}`} className="cell-link mono"><strong>{e.serial_number}</strong></Link></td>
                    <td data-label="Malli">{e.model}</td>
                    <td data-label="Asiakas">{e.customer_name ?? "–"}{e.customer_team ? <span className="muted"> · {e.customer_team}</span> : null}</td>
                    <td data-label="Sinetti" className="mono">{e.seal_number ?? "–"}</td>
                    <td className="num" data-label="Tunnit">{e.latest_hours != null ? `${formatNumber(e.latest_hours, 1)} h` : "–"}</td>
                    <td data-label="Viimeisin huolto">{e.last_service_date ? formatDate(e.last_service_date) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
