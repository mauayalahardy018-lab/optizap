"use client";
import { useCallback, useEffect, useState } from "react";
import { useRole } from "@/components/providers/RoleProvider";
import { useResource } from "@/components/providers/useResource";
import { patientDirectory } from "@/components/providers/patientDirectory";
import { PatientRegistration } from "@/components/PatientRegistration";
import {
  createAppointmentApi,
  fetchAppointmentsApi,
  fetchAvailableSlotsApi,
  fetchOptometristsApi,
  readPages,
  rescheduleAppointmentApi,
  updateAppointmentStatusApi,
} from "@/components/providers/apiClient";
import type {
  Appointment,
  AppointmentStatus,
  UserRole,
} from "@/types/database";

const zone = "America/Mexico_City";
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const localTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-MX", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
  });
const labels: Record<AppointmentStatus, string> = {
  scheduled: "Programada",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
  no_show: "No asistió",
};
const listAppointments = () =>
  readPages((offset) => fetchAppointmentsApi({ offset, limit: 100 }));

export default function CitasPage() {
  const { currentUser } = useRole();
  return (
    currentUser && <Agenda role={currentUser.role} userId={currentUser.id} />
  );
}
function Agenda({ role, userId }: { role: UserRole; userId: string }) {
  const [revision, reload] = useState(0);
  const patients = useResource(
    useCallback(() => patientDirectory(role), [role]),
    revision,
  );
  const optos = useResource(fetchOptometristsApi);
  const agenda = useResource(listAppointments, revision);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [patient, setPatient] = useState(""),
    [opto, setOpto] = useState("");
  const [day, setDay] = useState(today),
    [selected, setSelected] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const sku = new URLSearchParams(window.location.search).get("sku");
    if (sku) setReason("Prueba de producto · SKU " + sku.slice(0, 100));
  }, []);
  const doctor = role === "optometrista" ? userId : opto;
  const patientId = role === "cliente" ? patients.data?.[0]?.id : patient;
  const slots = useResource(
    useCallback(
      () =>
        doctor && day
          ? fetchAvailableSlotsApi({
              date: day,
              optometrist_id: doctor,
              duration_minutes: 45,
            })
          : Promise.resolve([]),
      [doctor, day],
    ),
    revision,
  );
  const slot = slots.data?.find((s) => s.starts_at === selected);
  const refresh = () => reload((v) => v + 1);
  async function save(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      setEditing(null);
      setSelected("");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return (
    <main className="operation">
      <h1>Agenda de citas</h1>
      {role !== "cliente" && (
        <PatientRegistration
          admin={role === "admin"}
          patients={patients.data ?? []}
          onSaved={refresh}
        />
      )}
      <p role="alert">
        {patients.error || optos.error || agenda.error || slots.error}
      </p>
      {role === "cliente" && patients.data?.length === 0 && (
        <p>
          Recepción debe registrar tu expediente y solicitar su vinculación
          antes de reservar.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!slot || !patientId) return;
          void save(
            () =>
              editing
                ? rescheduleAppointmentApi(editing.id, {
                    ...slot,
                    optometrist_id: doctor,
                  })
                : createAppointmentApi({
                    ...slot,
                    optometrist_id: doctor,
                    patient_id: patientId,
                    reason: reason || null,
                  }),
            editing ? "Cita reprogramada." : "Cita registrada.",
          );
        }}
      >
        <h2>{editing ? "Reprogramar cita" : "Nueva cita"}</h2>
        <label>
          Paciente
          <select
            required
            disabled={!!editing || role === "cliente"}
            value={patientId ?? ""}
            onChange={(e) => setPatient(e.target.value)}
          >
            <option value="">Seleccionar</option>
            {patients.data?.map((p) => (
              <option value={p.id} key={p.id}>
                {p.full_name} · {p.birth_date ?? p.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          Optometrista
          <select
            required
            disabled={role === "optometrista"}
            value={doctor}
            onChange={(e) => {
              setOpto(e.target.value);
              setSelected("");
            }}
          >
            <option value="">Seleccionar</option>
            {optos.data?.map((p) => (
              <option value={p.id} key={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha
          <input
            required
            type="date"
            min={today()}
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setSelected("");
            }}
          />
        </label>
        <label>
          Horario disponible (Ciudad de México)
          <select
            value={slot?.starts_at ?? ""}
            required
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">
              {doctor && slots.data?.length === 0
                ? "Sin turnos disponibles"
                : "Seleccionar horario"}
            </option>
            {slots.data?.map((s) => (
              <option key={s.starts_at} value={s.starts_at}>
                {localTime(s.starts_at)} – {localTime(s.ends_at)}
              </option>
            ))}
          </select>
        </label>
        {!editing && (
          <label>
            Motivo
            <input
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        )}
        <button
          disabled={
            busy ||
            !slot ||
            !patientId ||
            !patients.data?.some((p) => p.id === patientId)
          }
        >
          Guardar cita
        </button>
        {editing && (
          <button type="button" onClick={() => setEditing(null)}>
            Salir de reprogramación
          </button>
        )}
      </form>
      <p role="status">{message}</p>
      <h2>Citas registradas</h2>
      {agenda.data?.length === 0 && <p>Sin citas registradas.</p>}
      {agenda.data?.map((a) => (
        <article key={a.id}>
          <strong>
            {patients.data?.find((p) => p.id === a.patient_id)?.full_name ??
              a.patient_id}
          </strong>{" "}
          · {new Date(a.starts_at).toLocaleString("es-MX", { timeZone: zone })}{" "}
          · {labels[a.status]}
          <p>{a.reason}</p>
          {["scheduled", "confirmed"].includes(a.status) && (
            <>
              {role !== "cliente" && (
                <button
                  disabled={busy}
                  onClick={() => {
                    setEditing(a);
                    setPatient(a.patient_id);
                    setOpto(a.optometrist_id);
                    setSelected("");
                    setMessage("");
                  }}
                >
                  Reprogramar
                </button>
              )}
              {(["confirmed", "completed", "no_show", "cancelled"] as const)
                .filter((s) =>
                  role === "cliente"
                    ? s === "cancelled" && new Date(a.starts_at) > new Date()
                    : s !== "confirmed" || a.status === "scheduled",
                )
                .map((s) => (
                  <button
                    key={s}
                    disabled={busy}
                    onClick={() =>
                      void save(
                        () => updateAppointmentStatusApi(a.id, s),
                        "Estado actualizado.",
                      )
                    }
                  >
                    {labels[s]}
                  </button>
                ))}
            </>
          )}
        </article>
      ))}
    </main>
  );
}
