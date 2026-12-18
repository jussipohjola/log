"use server";
import { redirect } from "next/navigation";
import { get, run } from "@/lib/db";
import { createSession, destroySession, hashPassword, userCount, verifyPassword } from "@/lib/auth";

export type LoginState = { error?: string };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const user = await get<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE username = ? AND active = 1",
    username,
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    return { error: "Väärä käyttäjätunnus tai salasana." };
  }
  await createSession(user.id);
  redirect("/");
}

/** Ensimmäinen käynnistys: luodaan pääkäyttäjä, jos käyttäjiä ei vielä ole. */
export async function setupAdmin(_: LoginState, form: FormData): Promise<LoginState> {
  if ((await userCount()) > 0) return { error: "Pääkäyttäjä on jo luotu." };
  const name = String(form.get("name") ?? "").trim();
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!name || !username) return { error: "Nimi ja käyttäjätunnus ovat pakollisia." };
  if (password.length < 8) return { error: "Salasanan on oltava vähintään 8 merkkiä." };
  const r = await run(
    "INSERT INTO users (username, name, password_hash, role) VALUES (?, ?, ?, 'admin')",
    username,
    name,
    hashPassword(password),
  );
  await createSession(Number(r.lastInsertRowid));
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
