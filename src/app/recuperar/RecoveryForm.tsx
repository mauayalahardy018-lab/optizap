"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { requestJson } from "@/components/providers/apiClient";

export function RecoveryForm({ changing, initialError }: { changing: boolean; initialError: string }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(initialError);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      if (changing) {
        const password = String(fields.get("password"));
        if (password !== fields.get("confirm")) throw new Error("Las contraseñas deben coincidir.");
        await requestJson("/api/auth/password", {method: "POST", body: JSON.stringify({password})});
      } else {
        await requestJson("/api/auth/recover", {method: "POST", body: JSON.stringify({email: String(fields.get("email")).trim()})});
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
    {done ? <p role="status">{changing ? "Tu contraseña se guardó." : "Si el correo tiene cuenta, recibirás un enlace. Ábrelo en este mismo navegador y equipo. Si tu correo usa otro navegador, copia el enlace y pégalo aquí en la barra de direcciones."}</p> :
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
