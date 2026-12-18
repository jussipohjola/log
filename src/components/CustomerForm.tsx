import Link from "next/link";
import { saveCustomer } from "@/lib/actions";
import type { Customer } from "@/lib/domain";
import { Field, TextArea } from "./ui";

export function CustomerForm({ c, returnTo }: { c?: Customer; returnTo?: string }) {
  return (
    <form action={saveCustomer} className="card">
      {c && <input type="hidden" name="id" value={c.id} />}
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <div className="form-grid">
        <Field label="Nimi" name="name" defaultValue={c?.name} required />
        <Field label="Tiimi / talli" name="team" defaultValue={c?.team} />
        <Field label="Puhelin" name="phone" type="tel" defaultValue={c?.phone} />
        <Field label="Sähköposti" name="email" type="email" defaultValue={c?.email} />
        <Field label="Y-tunnus" name="business_id" defaultValue={c?.business_id} hint="(yritysasiakkaat)" />
      </div>
      <TextArea label="Laskutusosoite" name="address" defaultValue={c?.address} rows={3} />
      <TextArea label="Muistiinpanot" name="notes" defaultValue={c?.notes} rows={2} />
      <div className="actions">
        <button className="btn primary">Tallenna</button>
        <Link href={c ? `/asiakkaat/${c.id}` : returnTo ?? "/asiakkaat"} className="btn">Peruuta</Link>
      </div>
    </form>
  );
}
