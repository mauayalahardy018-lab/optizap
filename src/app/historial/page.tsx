"use client";
import { PrintSlip } from "@/components/PrintSlip";
import { useCallback, useState } from "react";
import type {
  ClinicalExamInput,
  EyeSide,
  Patient,
  UserProfile,
} from "@/types/database";
import { useRole } from "@/components/providers/RoleProvider";
import { useResource } from "@/components/providers/useResource";
import { patientDirectory } from "@/components/providers/patientDirectory";
import {
  createClinicalExamApi,
  fetchMyHistoryApi,
  fetchOptometristsApi,
  fetchPatientHistoryApi,
} from "@/components/providers/apiClient";

function ExamForm({
  patient,
  user,
  onSaved,
}: {
  patient: Patient;
  user: UserProfile;
  onSaved: () => void;
}) {
  const directory = useResource(fetchOptometristsApi);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const eyes: EyeSide[] = ["OD", "OI"];
  const measures = [
    ["sphere", "Esfera", -30, 30],
    ["cylinder", "Cilindro", -12, 12],
    ["axis", "Eje", 0, 180],
    ["addition", "Adición", 0, 4],
    ["pupillary_distance_mm", "DIP monocular (mm)", 20, 45],
  ] as const;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          data = new FormData(form);
        const value = (key: string) => String(data.get(key) ?? "").trim();
        const payload: ClinicalExamInput = {
          record: {
            patient_id: patient.id,
            optometrist_id:
              user.role === "optometrista" ? user.id : value("doctor"),
            chief_complaint: value("complaint") || null,
            medical_history: value("history") || null,
            allergies: value("allergies") || null,
            diagnosis: value("diagnosis") || null,
            notes: value("notes") || null,
          },
          prescriptions: eyes.map((eye) => {
            const measure = (field: string) => value(eye + field);
            return {
              eye,
              sphere: Number(measure("sphere")),
              cylinder: Number(measure("cylinder")),
              axis: measure("axis") ? Number(measure("axis")) : null,
              addition: Number(measure("addition")),
              pupillary_distance_mm: measure("pupillary_distance_mm")
                ? Number(measure("pupillary_distance_mm"))
                : null,
              visual_acuity: measure("acuity") || null,
            };
          }),
        };
        setBusy(true);
        setMessage("");
        try {
          await createClinicalExamApi(payload);
          form.reset();
          onSaved();
          setMessage("Consulta guardada.");
        } catch (err) {
          setMessage((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Nueva consulta de {patient.full_name}</h2>
      <p>
        Paciente {patient.id} · Nacimiento{" "}
        {patient.birth_date ?? "sin registrar"}
      </p>
      {user.role === "admin" && (
        <label>
          Optometrista
          <select name="doctor" required defaultValue="">
            <option value="">Seleccionar</option>
            {directory.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name}
              </option>
            ))}
          </select>
          {directory.error}
        </label>
      )}
      <label>
        Motivo de consulta
        <input name="complaint" />
      </label>
      <label>
        Antecedentes
        <textarea name="history" />
      </label>
      <label>
        Alergias
        <input name="allergies" />
      </label>
      <label>
        Diagnóstico
        <textarea name="diagnosis" />
      </label>
      <label>
        Notas
        <textarea name="notes" />
      </label>
      {eyes.map((eye) => (
        <fieldset key={eye}>
          <legend>{eye}</legend>
          {measures.map(([field, label, min, max]) => (
            <label key={field}>
              {label}
              <input
                name={eye + field}
                type="number"
                min={min}
                max={max}
                step={field === "axis" ? 1 : 0.01}
                required={["sphere", "cylinder", "addition"].includes(field)}
              />
            </label>
          ))}
          <label>
            Agudeza visual
            <input name={eye + "acuity"} />
          </label>
        </fieldset>
      ))}
      <button disabled={busy}>Guardar consulta de {patient.full_name}</button>
      <p role="status">{message}</p>
    </form>
  );
}

function PatientHistory({
  patient,
  user,
}: {
  patient: Patient;
  user: UserProfile;
}) {
  const [page, setPage] = useState(0),
    [revision, reload] = useState(0);
  const history = useResource(
    useCallback(() => {
      const params = { offset: page * 25, limit: 25 };
      return user.role === "cliente"
        ? fetchMyHistoryApi(params)
        : fetchPatientHistoryApi(patient.id, params);
    }, [patient.id, user.role, page]),
    revision,
  );
  return (
    <>
      <h2>Historial de {patient.full_name}</h2>
      <p role="alert">{history.error}</p>
      {history.data?.total === 0 && <p>Sin consultas registradas.</p>}
      {history.data?.records.map((r) => (
        <article key={r.id}>
          <PrintSlip title="Receta óptica" lines={[
            patient.full_name, new Date(r.examined_at).toLocaleDateString("es-MX",{timeZone:"America/Mexico_City"}),
            "Consulta "+r.id, "Profesional "+r.optometrist_id,
            ...r.prescriptions.map(rx=>rx.eye+" · Esf "+rx.sphere+" · Cil "+rx.cylinder+" · Eje "+(rx.axis??"—")+" · Ad "+rx.addition+" · DIP "+(rx.pupillary_distance_mm??"—")+" mm · AV "+(rx.visual_acuity??"—"))
          ]}/>
          <h3>{new Date(r.examined_at).toLocaleDateString("es-MX")}</h3>
          <p>
            Motivo: {r.chief_complaint} · Diagnóstico: {r.diagnosis}
          </p>
          <p>
            Antecedentes: {r.medical_history} · Alergias: {r.allergies}
          </p>
          <p>{r.notes}</p>
          {r.prescriptions.map((rx) => (
            <p key={rx.id}>
              <strong>{rx.eye}</strong> · Esfera {rx.sphere} · Cilindro{" "}
              {rx.cylinder} · Eje {rx.axis ?? "—"} · Adición {rx.addition} · DIP{" "}
              {rx.pupillary_distance_mm ?? "—"} mm · AV{" "}
              {rx.visual_acuity ?? "—"}
            </p>
          ))}
        </article>
      ))}
      {page > 0 && (
        <button onClick={() => setPage(page - 1)}>Anteriores</button>
      )}
      {history.data && (page + 1) * 25 < history.data.total && (
        <button onClick={() => setPage(page + 1)}>Siguientes</button>
      )}
      {user.role !== "cliente" && (
        <ExamForm
          patient={patient}
          user={user}
          onSaved={() => {
            setPage(0);
            reload((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
export default function HistorialPage() {
  const { currentUser } = useRole();
  const [id, setId] = useState("");
  const patients = useResource(
    useCallback(
      () =>
        currentUser ? patientDirectory(currentUser.role) : Promise.resolve([]),
      [currentUser?.id, currentUser?.role],
    ),
  );
  const patient =
    currentUser?.role === "cliente"
      ? patients.data?.[0]
      : patients.data?.find((p) => p.id === id);
  return (
    <main className="operation">
      <h1>Expediente clínico</h1>
      <p role="alert">{patients.error}</p>
      {patients.data?.length === 0 && (
        <p>
          {currentUser?.role === "cliente"
            ? "Aún no tienes un expediente vinculado. Contacta a recepción."
            : "Sin pacientes registrados."}
        </p>
      )}
      {currentUser?.role !== "cliente" && (
        <label>
          Paciente
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">Seleccionar paciente</option>
            {patients.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} · {p.birth_date ?? p.id}
              </option>
            ))}
          </select>
        </label>
      )}
      {patient && currentUser && (
        <PatientHistory key={patient.id} patient={patient} user={currentUser} />
      )}
    </main>
  );
}
