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
  const [patientId, setPatientId] = useState("");
  const [accountId, setAccountId] = useState("");
  const unlinkedPatients = patients.filter((patient) => !patient.profile_id);
  const availableAccounts = data?.filter(
    (account) => !patients.some((patient) => patient.profile_id === account.id),
  ) ?? [];
  const canLink = unlinkedPatients.some((patient) => patient.id === patientId)
    && availableAccounts.some((account) => account.id === accountId);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!canLink || busy) return;
        setBusy(true);
        setMessage("");
        try {
          await linkPatientApi(patientId, accountId);
          setPatientId("");
          setAccountId("");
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
      <p>Elige un expediente y la cuenta de cliente que le corresponde.</p>
      <label>
        Paciente
        <select name="patient" value={patientId} disabled={busy || !unlinkedPatients.length}
          onChange={(event) => setPatientId(event.target.value)}>
          <option value="">Elegir paciente</option>
          {unlinkedPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} · {p.birth_date ?? p.id}
              </option>
            ))}
        </select>
      </label>
      <label>
        Cuenta
        <select name="account" value={accountId} disabled={busy || !availableAccounts.length}
          onChange={(event) => setAccountId(event.target.value)}>
          <option value="">Elegir cuenta</option>
          {availableAccounts.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email}
              </option>
            ))}
        </select>
      </label>
      {error ? <p role="alert">No se pudieron consultar las cuentas: {error}</p>
        : !data ? <p role="status">Consultando cuentas de cliente…</p>
        : !availableAccounts.length && (
          <p role="status">No hay cuentas de cliente disponibles. El paciente puede conservar su expediente sin cuenta. Para darle acceso, primero debe crear su cuenta de cliente.</p>
        )}
      <button disabled={busy || !canLink}>Vincular</button>
      {message && <p role="status">{message}</p>}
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
          <input type="tel" name="phone" maxLength={40} />
        </label>
        <button disabled={busy}>Registrar</button>
        <p role="status">{message}</p>
      </form>
      {admin && <LinkAccount patients={patients} onSaved={onSaved} />}
    </details>
  );
}
