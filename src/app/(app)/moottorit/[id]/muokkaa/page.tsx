import { notFound } from "next/navigation";
import { getEngine } from "@/lib/queries";
import { EngineForm } from "@/components/EngineForm";
import { deleteEngine } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { ConfirmButton } from "@/components/ConfirmButton";

export default async function EditEngine({ params }: { params: Promise<{ id: string }> }) {
  const e = await getEngine(Number((await params).id));
  if (!e) notFound();
  const user = await currentUser();
  return (
    <>
      <div className="page-head"><h1>Muokkaa moottoria</h1></div>
      <EngineForm e={e} />
      {user?.role === "admin" && (
        <form action={deleteEngine}>
          <input type="hidden" name="id" value={e.id} />
          <ConfirmButton message="Poistetaanko moottori ja KOKO sen huoltohistoria? Tätä ei voi perua.">Poista moottori</ConfirmButton>
        </form>
      )}
    </>
  );
}
