"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarDays } from "lucide-react";

import { useRole } from "@/components/providers/RoleProvider";

export default function HomePage() {
  const { activeRole } = useRole();
  const reception = activeRole === "vendedor";
  return (
    <main className="og-wrap home">
      <section className="cover">
        <div className="cover-copy">
          <h1>
            Tu óptica,
            <br />
            <em>más cerca.</em>
          </h1>
          <p>
            Consulta armazones y micas o elige un horario para tu próximo examen
            de la vista.
          </p>
          <div className="cover-actions">
            <Link className="primary-link" href="/catalogo">
              Explorar catálogo <ArrowRight size={18} />
            </Link>
            <Link className="text-link" href="/citas">
              Agendar una cita
            </Link>
          </div>
        </div>
        <figure className="cover-photo">
          <Image
            src="/catalogo/clubmaster.webp"
            alt="Vista frontal del armazón Ray-Ban Clubmaster"
            width={840}
            height={420}
            priority
          />
          <figcaption>
            <span>Ray-Ban</span>
            <i>Clubmaster</i>
          </figcaption>
        </figure>
      </section>
      <section className="care">
        <div>
          <p className="folio">Atención optométrica</p>
          <h2>Mi consulta</h2>
        </div>
        <div className="care-links">
          <Link href="/citas">
            <span>
              Mis citas<small>Consulta horarios y revisa tus reservas.</small>
            </span>
            <CalendarDays size={21} />
          </Link>
          <Link href={reception ? "/dashboard/caja" : "/historial"}>
            <span>
              {reception ? "Caja y tickets" : "Mi expediente"}
              <small>
                {reception
                  ? "Registra ventas y consulta los tickets emitidos."
                  : "Revisa tus graduaciones y recetas ópticas."}
              </small>
            </span>
            <ArrowRight size={21} />
          </Link>
        </div>
      </section>
    </main>
  );
}
