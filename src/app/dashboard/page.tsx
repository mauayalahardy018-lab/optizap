"use client";
import Link from "next/link";
import { useRole } from "@/components/providers/RoleProvider";
import { useResource } from "@/components/providers/useResource";
import {
  fetchCatalogProductsApi,
  fetchPatientsApi,
  fetchUsersApi,
  fetchMyHistoryApi,
  FrontendApiError,
  fetchAppointmentsApi,
  readPages,
} from "@/components/providers/apiClient";

async function inventory() {
  const [frames, lenses] = await Promise.all(
    (["frames", "lenses"] as const).map((kind) =>
      readPages((offset) =>
        fetchCatalogProductsApi(kind, { limit: 100, offset }),
      ),
    ),
  );
  const products = [...frames, ...lenses];
  return {
    models: products.length,
    units: products.reduce((sum, p) => sum + p.stock, 0),
  };
}
const upcoming = () =>
  fetchAppointmentsApi({ from: new Date().toISOString(), limit: 10 });
const firstPatients = () => fetchPatientsApi({ limit: 1 });
const recentProfiles = () => fetchUsersApi({ limit: 4 });
async function personalExam() {
  try {
    return (await fetchMyHistoryApi({ limit: 1 })).records[0] ?? null;
  } catch (err) {
    if (err instanceof FrontendApiError && err.code === "NOT_FOUND")
      return null;
    throw err;
  }
}
function PatientSummary() {
  const patients = useResource(firstPatients);
  return (
    <section>
      <h2>Pacientes registrados</h2>
      {patients.error && <p role="alert">{patients.error}</p>}
      {patients.data && <p>{patients.data.total} pacientes</p>}
    </section>
  );
}
function ProfileSummary() {
  const users = useResource(recentProfiles);
  return (
    <section>
      <h2>Perfiles de usuario</h2>
      {users.error && <p role="alert">{users.error}</p>}
      {users.data && (
        <>
          <p>{users.data.total} perfiles</p>
          {users.data.items.map((user) => (
            <p key={user.id}>
              {user.full_name} · {user.role}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
function PrescriptionSummary() {
  const exam = useResource(personalExam);
  return (
    <section>
      <h2>Mi última graduación</h2>
      {exam.error && <p role="alert">{exam.error}</p>}
      {exam.data === null && <p>Sin graduación registrada.</p>}
      {exam.data?.prescriptions.map((rx) => (
        <p key={rx.id}>
          {rx.eye} · Esfera {rx.sphere} · Cilindro {rx.cylinder} · Eje{" "}
          {rx.axis ?? "—"} · Adición {rx.addition} · DIP{" "}
          {rx.pupillary_distance_mm ?? "—"} mm · AV {rx.visual_acuity ?? "—"}
        </p>
      ))}
    </section>
  );
}
export default function Dashboard() {
  const { currentUser } = useRole();
  const agenda = useResource(upcoming);
  const { data, error } = useResource(inventory);
  return (
    <main className="operation">
      <h1>Panel de {currentUser?.full_name}</h1>
      <nav className="flex flex-wrap gap-4">
        <Link href="/citas">Agenda y pacientes</Link>
        {currentUser?.role !== "vendedor" && (
          <Link href="/historial">Expediente clínico</Link>
        )}
        {currentUser?.role === "admin" && (
          <Link href="/dashboard/usuarios">Gestión de usuarios</Link>
        )}
        {currentUser?.role==="admin" && <Link href="/dashboard/inventario">Administrar inventario</Link>}
        {(currentUser?.role==="admin" || currentUser?.role==="vendedor") && <Link href="/dashboard/caja">Caja y tickets</Link>}
        <Link href="/catalogo">Catálogo</Link>
      </nav>
      {currentUser?.role === "admin" && (
        <section aria-labelledby="usuarios-por-rol">
          <h2 id="usuarios-por-rol">Ver usuarios por rol</h2>
          <nav aria-labelledby="usuarios-por-rol" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/dashboard/usuarios?rol=optometrista">Optometristas</Link>
            <Link href="/dashboard/usuarios?rol=vendedor">Recepción / Vendedores</Link>
            <Link href="/dashboard/usuarios?rol=cliente">Clientes</Link>
            <Link href="/dashboard/usuarios?rol=admin">Administradores</Link>
          </nav>
        </section>
      )}
      <section>
        <h2>Próximas citas</h2>
        {agenda.error && <p role="alert">{agenda.error}</p>}
        {agenda.data?.total === 0 && <p>Sin citas próximas.</p>}
        {agenda.data?.items.map((a) => (
          <p key={a.id}>
            {new Date(a.starts_at).toLocaleString("es-MX", {
              timeZone: "America/Mexico_City",
            })}{" "}
            · {a.reason} · {a.status}
          </p>
        ))}
      </section>
      <section>
        <h2>Inventario activo</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : data ? (
          <p>
            {data.models} modelos · {data.units} unidades
          </p>
        ) : (
          <p>Cargando inventario…</p>
        )}
      </section>
      {currentUser?.role === "cliente" ? (
        <PrescriptionSummary />
      ) : (
        <PatientSummary />
      )}
      {currentUser?.role === "admin" && <ProfileSummary />}
    </main>
  );
}
