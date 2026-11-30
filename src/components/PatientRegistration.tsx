"use client";
import { useState } from "react";
import type { Patient } from "@/types/database";
import {
  fetchUsersApi,
  linkPatientApi,
  readPages,
  registerPatientApi,
} from "./providers/apiClient";
import { useResource } from "./providers/useResource";

const accounts = async () =>
  (await readPages((offset) => fetchUsersApi({ offset, limit: 100 }))).filter(
    (p) => p.role === "cliente",
  );
function LinkAccount({
  patients,
  onSaved,
}: {
  patients: Patient[];
  onSaved: () => void;
}) {
  const { data, error } = useResource(accounts);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        setBusy(true);
        setMessage("");
        try {
          await linkPatientApi(
            String(values.get("patient")),
            String(values.get("account")),
          );
          onSaved();
          setMessage("Cuenta vinculada.");
        } catch (err) {
          setMessage((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Vincular cuenta a paciente sin cuenta</h3>
      <label>
        Paciente
        <select required name="patient" defaultValue="">
          <option value="">Elegir paciente</option>
          {patients
            .filter((p) => !p.profile_id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} · {p.birth_date ?? p.id}
              </option>
            ))}
        </select>
      </label>
      <label>
        Cuenta
        <select required name="account" defaultValue="">
          <option value="">Elegir cuenta</option>
          {data
            ?.filter((u) => !patients.some((p) => p.profile_id === u.id))
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.email}
              </option>
            ))}
        </select>
      </label>
      <button disabled={busy}>Vincular</button>
      <p role="status">{error || message}</p>
    </form>
  );
}
export function PatientRegistration({
  admin,
  patients,
  onSaved,
}: {
  admin: boolean;
  patients: Patient[];
  onSaved: () => void;
}) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details>
      <summary>Registrar paciente{admin && " o vincular cuenta"}</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = new FormData(form);
          setMessage("");
          setBusy(true);
          try {
            await registerPatientApi({
              full_name: String(values.get("name")),
              birth_date: String(values.get("dob")) || null,
              phone: String(values.get("phone")) || null,
            });
            form.reset();
            setMessage("Paciente registrado.");
            onSaved();
          } catch (err) {
            setMessage((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Nombre completo
          <input name="name" required maxLength={200} />
        </label>
        <label>
          Fecha de nacimiento
          <input type="date" name="dob" />
        </label>
        <label>
          Teléfono
          <input type="tel" name="phone" />
        </label>
        <button disabled={busy}>Registrar</button>
        <p role="status">{message}</p>
      </form>
      {admin && <LinkAccount patients={patients} onSaved={onSaved} />}
    </details>
  );
}
