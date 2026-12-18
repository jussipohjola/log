import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Nav } from "@/components/Nav";
import { logout } from "../login/actions";
import { Flash } from "@/components/Flash";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <span className="brand-mark" />
            Moottorihuolto
          </Link>
          <Nav />
          <div className="user-menu">
            <span className="username">{user.name}</span>
            <form action={logout}>
              <button className="btn small">Ulos</button>
            </form>
          </div>
        </div>
      </header>
      <main>
        <Suspense>
          <Flash />
        </Suspense>
        {children}
      </main>
    </>
  );
}
