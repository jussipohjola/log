import { currentUser } from "@/lib/auth";
import { renderInvoice } from "@/lib/pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response("Kirjaudu sisään", { status: 401 });
  const r = await renderInvoice(Number((await params).id));
  if (!r) return new Response("Laskua ei löytynyt", { status: 404 });
  return new Response(new Uint8Array(r.buffer), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="lasku-${r.s.invoice_number}.pdf"` },
  });
}
