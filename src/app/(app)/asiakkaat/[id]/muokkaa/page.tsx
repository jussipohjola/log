import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/queries";
import { CustomerForm } from "@/components/CustomerForm";
import { deleteCustomer } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { ConfirmButton } from "@/components/ConfirmButton";

export default async function EditCustomer({ params }: { params: Promise<{ id: string }> }) {
  const c = await getCustomer(Number((await params).id));
  if (!c) notFound();
  const user = await currentUser();
  return (
    <>
      <div className="page-head"><h1>Muokkaa asiakasta</h1></div>
      <CustomerForm c={c} />
      {user?.role === "admin" && (
        <form action={deleteCustomer}>
          <input type="hidden" name="id" value={c.id} />
          <ConfirmButton message="Poistetaanko asiakas? Moottorit ja huoltohistoria säilyvät ilman asiakasta.">Poista asiakas</ConfirmButton>
        </form>
      )}
    </>
  );
}
