import Link from "next/link";
import { saveEngine } from "@/lib/actions";
import { ENGINE_MODELS, type Engine } from "@/lib/domain";
import { listCustomers } from "@/lib/queries";
import { Field, Select, TextArea } from "./ui";

export async function EngineForm({ e, customerId }: { e?: Engine; customerId?: number }) {
  const customers = await listCustomers();
  return (
    <form action={saveEngine} className="card">
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="form-grid">
        <div>
          <Select
            label="Asiakas"
            name="customer_id"
            options={customers.map((c) => ({ value: c.id, label: c.team ? `${c.name} (${c.team})` : c.name }))}
            defaultValue={e?.customer_id ?? customerId}
            emptyLabel="– Ei asiakasta –"
          />
          {!e && (
            <p className="small" style={{ marginTop: -6 }}>
              <Link href="/asiakkaat/uusi?returnTo=/moottorit/uusi">+ Uusi asiakas</Link>
            </p>
          )}
        </div>
        <Field label="Valmistaja" name="make" defaultValue={e?.make ?? "IAME"} />
        <Select label="Malli" name="model" options={ENGINE_MODELS.map((m) => ({ value: m, label: m }))} defaultValue={e?.model ?? "X30 Senior"} required />
        <Field label="Sarjanumero" name="serial_number" defaultValue={e?.serial_number} required />
        <Field label="Sinetin numero" name="seal_number" defaultValue={e?.seal_number} />
      </div>
      <TextArea label="Muistiinpanot" name="notes" defaultValue={e?.notes} rows={2} />
      <div className="actions">
        {!e && (
          <button className="btn primary" name="then" value="service">
            Tallenna ja aloita huolto
          </button>
        )}
        <button className={e ? "btn primary" : "btn"}>Tallenna</button>
        <Link href={e ? `/moottorit/${e.id}` : "/moottorit"} className="btn">Peruuta</Link>
      </div>
    </form>
  );
}
