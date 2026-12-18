import Link from "next/link";
import { formatDate, formatEur, formatNumber } from "@/lib/domain";
import type { ServiceRow } from "@/lib/queries";
import { InvoiceBadge, StatusBadge } from "./ui";

export function ServiceTable({ rows, showEngine = true, showBilling = false }: { rows: ServiceRow[]; showEngine?: boolean; showBilling?: boolean }) {
  if (rows.length === 0) return <p className="empty">Ei huoltoja.</p>;
  return (
    <div className="table-wrap">
      <table className="responsive">
        <thead>
          <tr>
            <th>Vastaanotettu</th>
            {showEngine && <th>Moottori</th>}
            {showEngine && <th>Asiakas</th>}
            <th>Tyyppi</th>
            <th>Tunnit</th>
            <th>Tila</th>
            {showBilling && <th className="num">Summa</th>}
            {showBilling && <th>Lasku</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td data-label="Pvm">
                <Link href={`/huollot/${s.id}`} className="cell-link">
                  <strong>{formatDate(s.received_date)}</strong>
                </Link>
              </td>
              {showEngine && (
                <td>
                  <Link href={`/huollot/${s.id}`} className="cell-link">
                    {s.model} · <span className="mono">{s.serial_number}</span>
                  </Link>
                </td>
              )}
              {showEngine && <td data-label="Asiakas">{s.customer_name ?? "–"}</td>}
              <td data-label="Tyyppi">{s.service_type}</td>
              <td data-label="Tunnit" className="mono">{s.hours_reading != null ? `${formatNumber(s.hours_reading, 1)} h` : "–"}</td>
              <td>
                <StatusBadge status={s.status} />
              </td>
              {showBilling && <td className="num" data-label="Summa">{formatEur(Math.round(s.gross_cents))}</td>}
              {showBilling && (
                <td>
                  <InvoiceBadge invoiceNumber={s.invoice_number} paidDate={s.paid_date} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
