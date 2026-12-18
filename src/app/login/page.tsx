import { redirect } from "next/navigation";
import { currentUser, userCount } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  const setup = (await userCount()) === 0;
  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="row" style={{ marginBottom: 16 }}>
          <span className="brand-mark" />
          <h1 style={{ margin: 0 }}>Moottorihuolto</h1>
        </div>
        {setup && (
          <p className="notice small">
            Tervetuloa! Luo ensin pääkäyttäjä. Muut käyttäjät lisätään myöhemmin kohdasta Asetukset.
          </p>
        )}
        <LoginForm setup={setup} />
      </div>
    </div>
  );
}
