import Link from "next/link";
import { dashboardCounts, listServices } from "@/lib/queries";
import { ServiceTable } from "@/components/ServiceTable";

export default async function Dashboard() {
  const c = await dashboardCounts();
  const open = await listServices({ status: "avoimet" });
  const ready = await listServices({ status: "valmis", limit: 10 });
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Etusivu</h1>
          <div className="sub">Työn alla olevat ja luovutusta odottavat huollot</div>
        </div>
        <div className="row">
          <Link href="/moottorit" className="btn">Hae moottori</Link>
          <Link href="/huollot/uusi" className="btn primary">+ Uusi huolto</Link>
        </div>
      </div>

      <form action="/moottorit" className="search" style={{ marginBottom: 16 }}>
        <input type="search" name="q" placeholder="Sarjanumero, sinetti tai asiakas…" aria-label="Hae moottoria" />
        <button className="btn">Hae</button>
      </form>

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <Link className="stat" href="/huollot?tila=avoimet"><div className="n">{c.open}</div><div className="l">Avoimet huollot</div></Link>
        <Link className="stat" href="/huollot?tila=odottaa_osia"><div className="n">{c.waitingParts}</div><div className="l">Odottaa osia</div></Link>
        <Link className="stat" href="/huollot?tila=valmis"><div className="n">{c.ready}</div><div className="l">Valmiina luovutukseen</div></Link>
        <Link className="stat" href="/laskutus?tila=laskuttamatta"><div className="n">{c.unbilled}</div><div className="l">Laskuttamatta</div></Link>
        <Link className="stat" href="/laskutus?tila=avoin"><div className="n">{c.unpaid}</div><div className="l">Avoimet laskut</div></Link>
        <Link className="stat" href="/moottorit"><div className="n">{c.engines}</div><div className="l">Moottoria rekisterissä</div></Link>
      </div>

      <section className="card">
        <div className="card-head"><h2>Työn alla</h2></div>
        <ServiceTable rows={open} />
      </section>
      <section className="card">
        <div className="card-head"><h2>Valmiina luovutukseen</h2></div>
        <ServiceTable rows={ready} />
      </section>
    </>
  );
}
