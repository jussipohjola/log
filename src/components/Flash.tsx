"use client";
import { useSearchParams } from "next/navigation";

/** Näyttää ?virhe= ja ?tallennettu= -viestit sivun yläreunassa. */
export function Flash() {
  const sp = useSearchParams();
  const error = sp.get("virhe");
  if (error) return <div className="alert">{error}</div>;
  if (sp.get("tallennettu")) return <div className="notice">Tallennettu.</div>;
  return null;
}
