import Link from "next/link";
import { listServices } from "@/lib/queries";
import { ServiceTable } from "@/components/ServiceTable";
import { STATUSES } from "@/lib/domain";

export default async function Services({ searchParams }: { searchParams: Promise<{ q?: string; tila?: string }> }) {
  const { q, tila } = await searchParams;
  const rows = await listServices({ q, status: tila, limit: 300 });
  return (
    <>
      <div className="page-head">
        <h1>Huollot</h1>
        <Link href="/huollot/uusi" className="btn primary">+ Uusi huolto</Link>
      </div>
      <form className="search" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        <input type="search" name="q" defaultValue={q ?? ""} placeholder="Sarjanumero, asiakas, laskunro…" aria-label="Haku" style={{ minWidth: 200 }} />
        <select name="tila" defaultValue={tila ?? ""} aria-label="Tila" style={{ width: "auto" }}>
          <option value="">Kaikki tilat</option>
          <option value="avoimet">Avoimet</option>
          {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button className="btn">Hae</button>
      </form>
      <div className="card">
        <ServiceTable rows={rows} showBilling />
      </div>
    </>
  );
}
