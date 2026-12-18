"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Etusivu" },
  { href: "/huollot", label: "Huollot" },
  { href: "/moottorit", label: "Moottorit" },
  { href: "/asiakkaat", label: "Asiakkaat" },
  { href: "/varaosat", label: "Varaosat" },
  { href: "/laskutus", label: "Laskutus" },
  { href: "/asetukset", label: "Asetukset" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={active ? "active" : undefined}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
