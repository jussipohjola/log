import { CustomerForm } from "@/components/CustomerForm";

export default async function NewCustomer({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const { returnTo } = await searchParams;
  const safeReturn = returnTo?.startsWith("/") && !returnTo.startsWith("//") ? returnTo : undefined;
  return (
    <>
      <div className="page-head"><h1>Uusi asiakas</h1></div>
      <CustomerForm returnTo={safeReturn} />
    </>
  );
}
