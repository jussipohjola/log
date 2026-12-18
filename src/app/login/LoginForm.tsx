"use client";
import { useActionState } from "react";
import { login, setupAdmin, type LoginState } from "./actions";

export function LoginForm({ setup }: { setup: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(setup ? setupAdmin : login, {});
  return (
    <form action={action}>
      {state.error && <div className="alert">{state.error}</div>}
      {setup && (
        <div className="field">
          <label htmlFor="name">Nimi</label>
          <input id="name" name="name" type="text" required autoComplete="name" />
        </div>
      )}
      <div className="field">
        <label htmlFor="username">Käyttäjätunnus</label>
        <input id="username" name="username" type="text" required autoComplete="username" autoCapitalize="none" />
      </div>
      <div className="field">
        <label htmlFor="password">Salasana</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete={setup ? "new-password" : "current-password"}
          minLength={setup ? 8 : undefined}
        />
      </div>
      <button className="btn primary" style={{ width: "100%" }} disabled={pending}>
        {setup ? "Luo pääkäyttäjä" : "Kirjaudu"}
      </button>
    </form>
  );
}
