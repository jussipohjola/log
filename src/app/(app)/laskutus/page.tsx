import Link from "next/link";
import { setPaid } from "@/lib/actions";
import { computeTotals, formatDate, formatEur, todayIso } from "@/lib/domain";
import { listServices, serviceLines } from "@/lib/queries";
import { InvoiceBadge } from "@/components/ui";

const TABS = [
  { key: "laskuttamatta", label: "Laskuttamatta" },
  { key: "avoin", label: "Avoimet laskut" },
  { key: "maksettu", label: "Maksetut" },
];

export default async function Billing({ searchParams }: { searchParams: Promise<{ tila?: string }> }) {
  const { tila = "laskuttamatta" } = await searchParams;
  const rows = await listServices({ billing: tila, limit: 500 });
  const today = todayIso();
  // Lasketaan summat tarkasti samalla funktiolla kuin laskulla.
  const withTotals = await Promise.all(rows.map(async (s) => ({ s, t: computeTotals(await serviceLines(s.id)) })));
  const sum = withTotals.reduce((a, r) => a + r.t.grossCents, 0);
  const partsSum = withTotals.reduce((a, r) => a + r.t.partsNetCents, 0);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Laskutus</h1>
          <div className="sub">Valmiit huollot laskutetaan huollon sivulta kohdasta Varaosat ja laskutus.</div>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 16 }}>
        {TABS.map((t) => (
          <Link key={t.key} href={`/laskutus?tila=${t.key}`} className={`btn small ${tila === t.key ? "primary" : ""}`}>
            {t.label}
          </Link>
        ))}
      </div>
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="stat"><div className="n">{rows.length}</div><div className="l">Huoltoa</div></div>
        <div className="stat"><div className="n">{formatEur(sum)}</div><div className="l">Yhteensä (sis. alv)</div></div>
        <div className="stat"><div className="n">{formatEur(partsSum)}</div><div className="l">Josta varaosia (alv 0)</div></div>
      </div>
      <div className="card">
        {rows.length === 0 ? (
          <p className="empty">Ei huoltoja tässä näkymässä.</p>
        ) : (
          <div className="table-wrap">
            <table className="responsive">
              <thead>
                <tr>
                  <th>{tila === "laskuttamatta" ? "Valmistunut" : "Lasku"}</th>
                  <th>Asiakas</th>
                  <th>Moottori</th>
                  <th className="num">Varaosat</th>
                  <th className="num">Työ</th>
                  <th className="num">Yhteensä</th>
                  <th>Tila</th>
                  {tila === "avoin" && <th />}
                </tr>
              </thead>
              <tbody>
                {withTotals.map(({ s, t }) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/huollot/${s.id}#laskutus`} className="cell-link">
                        {s.invoice_number ? <strong>#{s.invoice_number}</strong> : <strong>{formatDate(s.completed_date ?? s.received_date)}</strong>}
                        {s.invoice_number && <div className="small muted">{formatDate(s.invoice_date)}</div>}
                      </Link>
                    </td>
                    <td data-label="Asiakas">{s.customer_name ?? "–"}</td>
                    <td data-label="Moottori">{s.model} <span className="mono muted">{s.serial_number}</span></td>
                    <td className="num" data-label="Varaosat">{formatEur(t.partsNetCents)}</td>
                    <td className="num" data-label="Työ">{formatEur(t.laborNetCents)}</td>
                    <td className="num" data-label="Yhteensä"><strong>{formatEur(t.grossCents)}</strong></td>
                    <td>
                      <InvoiceBadge invoiceNumber={s.invoice_number} paidDate={s.paid_date} />
                      {s.due_date && !s.paid_date && s.due_date < today && <span className="badge unbilled" style={{ marginLeft: 4 }}>Erääntynyt</span>}
                    </td>
                    {tila === "avoin" && (
                      <td className="right">
                        <form action={setPaid}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="paid" value="1" />
                          <input type="hidden" name="returnTo" value="/laskutus?tila=avoin" />
                          <button className="btn small">Maksettu</button>
                        </form>
                      </td>
                    )}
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
