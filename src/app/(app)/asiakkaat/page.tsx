import Link from "next/link";
import { listCustomers } from "@/lib/queries";
import { SearchForm } from "@/components/SearchForm";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const rows = await listCustomers(q);
  return (
    <>
      <div className="page-head">
        <h1>Asiakkaat</h1>
        <Link href="/asiakkaat/uusi" className="btn primary">+ Uusi asiakas</Link>
      </div>
      <SearchForm q={q} placeholder="Nimi, tiimi, puhelin…" />
      <div className="card">
        {rows.length === 0 ? (
          <p className="empty">Ei asiakkaita.</p>
        ) : (
          <div className="table-wrap">
            <table className="responsive">
              <thead>
                <tr><th>Nimi</th><th>Tiimi</th><th>Puhelin</th><th>Sähköposti</th><th className="num">Moottorit</th></tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/asiakkaat/${c.id}`} className="cell-link"><strong>{c.name}</strong></Link></td>
                    <td data-label="Tiimi">{c.team ?? "–"}</td>
                    <td data-label="Puhelin">{c.phone ? <a href={`tel:${c.phone}`}>{c.phone}</a> : "–"}</td>
                    <td data-label="Sähköposti">{c.email ?? "–"}</td>
                    <td className="num" data-label="Moottorit">{c.engine_count}</td>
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
