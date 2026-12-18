import { currentUser } from "@/lib/auth";
import { renderReport } from "@/lib/pdf";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response("Kirjaudu sisään", { status: 401 });
  const prices = new URL(req.url).searchParams.get("hinnat") === "1";
  const r = await renderReport(Number((await params).id), prices);
  if (!r) return new Response("Huoltoa ei löytynyt", { status: 404 });
  const name = `huoltoraportti-${r.s.serial_number}-${r.s.received_date}.pdf`.replace(/[^\w.-]/g, "_");
  return new Response(new Uint8Array(r.buffer), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"` },
  });
}
