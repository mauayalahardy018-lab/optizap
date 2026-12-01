"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getBrowserSupabaseClient } from "@/components/providers/apiClient";

export default function ConfirmarCuenta() {
  const proof = useRef("");
  const [type, setType] = useState<"signup" | "recovery" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (proof.current) return;
    const fields = new URLSearchParams(window.location.hash.slice(1));
    const purpose = fields.get("tipo");
    const token = fields.get("token_hash");
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if ((purpose !== "signup" && purpose !== "recovery") || !token) {
      setError("Abre el enlace completo que recibiste por correo.");
      return;
    }
    proof.current = token;
    setType(purpose);
  }, []);
  async function confirm() {
    if (!type || busy) return;
    setBusy(true);
    setError("");
    try {
      const client = getBrowserSupabaseClient();
      if (!client) throw new Error("El servicio de acceso no está disponible.");
      const { data, error } = await client.auth.verifyOtp({ type, token_hash: proof.current });
      if (error || !data.session) throw new Error("Este enlace ha caducado o ya fue utilizado.");
      window.location.replace(type === "recovery" ? "/recuperar?cambiar=1" : "/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo verificar el enlace.");
      setBusy(false);
    }
  }
  return <main className="operation max-w-lg">
    <h1>{type === "recovery" ? "Restablecer contraseña" : "Confirmar cuenta"}</h1>
    {type && <button disabled={busy} onClick={confirm}>{type === "recovery" ? "Elegir nueva contraseña" : "Confirmar mi correo"}</button>}
    {error && <p role="alert">{error} <Link href="/recuperar">Solicitar otro enlace</Link></p>}
  </main>;
}
