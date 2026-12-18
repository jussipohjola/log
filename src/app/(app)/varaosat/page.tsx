import Link from "next/link";
import { savePart, togglePart } from "@/lib/actions";
import { getSettings } from "@/lib/db";
import { formatEur, formatNumber } from "@/lib/domain";
import { listParts } from "@/lib/queries";
import { Field } from "@/components/ui";

const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function Parts({ searchParams }: { searchParams: Promise<{ q?: string; kaikki?: string; muokkaa?: string }> }) {
  const { q, kaikki, muokkaa } = await searchParams;
  const rows = await listParts(q, !!kaikki);
  const editing = muokkaa ? (await listParts(undefined, true)).find((p) => p.id === Number(muokkaa)) : undefined;
  const vat = (await getSettings()).vat_percent;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Varaosat</h1>
          <div className="sub">Hinnasto ja varastosaldo. Hinnat ilman arvonlisäveroa.</div>
        </div>
      </div>

      <details className="card add" open={!!editing} id="lomake">
        <summary className="btn primary">{editing ? "Muokkaa varaosaa" : "+ Uusi varaosa"}</summary>
        <form action={savePart}>
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="form-grid">
            <Field label="Nimi" name="name" defaultValue={editing?.name} required />
            <Field label="Osanumero" name="part_number" defaultValue={editing?.part_number} />
            <Field label="Myyntihinta (alv 0)" name="unit_price" inputMode="decimal" defaultValue={editing ? eur(editing.unit_price_cents) : ""} required hint="€" />
            <Field label="ALV %" name="vat_percent" inputMode="decimal" defaultValue={editing ? String(editing.vat_percent).replace(".", ",") : vat} />
            <Field label="Varastosaldo" name="stock" inputMode="numeric" defaultValue={editing?.stock} hint="(tyhjä = ei seurata)" />
          </div>
          <div className="actions">
            <button className="btn primary">Tallenna</button>
            {editing && <Link href="/varaosat" className="btn">Peruuta</Link>}
          </div>
        </form>
      </details>

      <form className="search" style={{ marginBottom: 16 }}>
        <input type="search" name="q" defaultValue={q ?? ""} placeholder="Nimi tai osanumero…" aria-label="Haku" />
        <label className="checkbox" style={{ whiteSpace: "nowrap" }}>
          <input type="checkbox" name="kaikki" value="1" defaultChecked={!!kaikki} /> Näytä poistetut
        </label>
        <button className="btn">Hae</button>
      </form>

      <div className="card">
        {rows.length === 0 ? (
          <p className="empty">Ei varaosia.</p>
        ) : (
          <div className="table-wrap">
            <table className="responsive">
              <thead>
                <tr><th>Nimi</th><th>Osanumero</th><th className="num">Hinta (alv 0)</th><th className="num">Sis. alv</th><th className="num">Saldo</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} style={p.active ? undefined : { opacity: 0.5 }}>
                    <td><strong>{p.name}</strong></td>
                    <td data-label="Osanumero" className="mono">{p.part_number ?? "–"}</td>
                    <td className="num" data-label="Hinta">{formatEur(p.unit_price_cents)}</td>
                    <td className="num" data-label="Sis. alv">{formatEur(Math.round(p.unit_price_cents * (1 + p.vat_percent / 100)))}</td>
                    <td className="num" data-label="Saldo">
                      {p.stock == null ? "–" : p.stock <= 0 ? <span className="badge unbilled">{formatNumber(p.stock)}</span> : formatNumber(p.stock)}
                    </td>
                    <td className="right nowrap">
                      <Link href={`/varaosat?muokkaa=${p.id}#lomake`} className="btn small">Muokkaa</Link>{" "}
                      <form action={togglePart} style={{ display: "inline" }}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn small">{p.active ? "Poista käytöstä" : "Palauta"}</button>
                      </form>
                    </td>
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
