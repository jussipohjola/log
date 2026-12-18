import { EngineForm } from "@/components/EngineForm";

export default async function NewEngine({ searchParams }: { searchParams: Promise<{ customerId?: string }> }) {
  const { customerId } = await searchParams;
  return (
    <>
      <div className="page-head"><h1>Uusi moottori</h1></div>
      <EngineForm customerId={customerId ? Number(customerId) : undefined} />
    </>
  );
}
