"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getBrowserSupabaseClient } from "@/components/providers/apiClient";

export function RecoveryForm({ changing, callback }: { changing: boolean; callback: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const db = getBrowserSupabaseClient();
      if (!db) throw new Error("El servicio de acceso no está disponible.");
      if (changing) {
        const password = String(fields.get("password"));
        if (password !== fields.get("confirm")) throw new Error("Las contraseñas deben coincidir.");
        const result = await db.auth.updateUser({ password });
        if (result.error) throw new Error("No pudimos guardar la contraseña. Usa una contraseña nueva o solicita otro enlace.");
      } else {
        const result = await db.auth.resetPasswordForEmail(String(fields.get("email")).trim(), { redirectTo: callback });
        if (result.error) throw new Error(result.error.status === 429
          ? "Espera unos minutos antes de solicitar otro correo."
          : "No se pudo solicitar el correo de recuperación.");
      }
      form.reset();
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="operation max-w-lg">
    <h1>{changing ? "Nueva contraseña" : "Recuperar mi cuenta"}</h1>
    {done ? <p role="status">{changing ? "Tu contraseña se guardó." : "Si el correo tiene cuenta, recibirás un enlace. Ábrelo en este navegador."}</p> :
      <form onSubmit={submit}>
        {changing ? <>
          <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
          <label>Confirmar contraseña<input name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
        </> : <label>Correo electrónico<input name="email" type="email" autoComplete="email" required /></label>}
        <button disabled={busy}>{changing ? "Guardar contraseña" : "Enviar enlace"}</button>
        {error && <p role="alert">{error}</p>}
      </form>}
    <Link href="/login">Volver al inicio de sesión</Link>
  </main>;
}
