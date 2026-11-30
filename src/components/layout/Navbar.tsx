"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Glasses } from "lucide-react";
import { useRole } from "@/components/providers/RoleProvider";
export function Navbar() {
  const path = usePathname(),
    { currentUser, activeRole, signOut } = useRole();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const links = [
    ["/catalogo", "Catálogo"],
    ["/citas", "Citas"],
  ];
  if (currentUser) {
    if (activeRole !== "vendedor") links.push(["/historial", "Expediente"]);
    links.push(["/dashboard", "Mi panel"]);
  }
  return (
    <header className="mast">
      <div className="og-wrap mast-row">
        <Link
          href="/"
          aria-label="Visión OptiGold, inicio"
          className="wordmark"
        >
          <Glasses aria-hidden="true" />
          Visión <i>OptiGold</i>
        </Link>
        <nav aria-label="Principal">
          {links.map(([href, name]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        {currentUser ? (
          <button
            className="account"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await signOut();
              } catch {
                setError("No se pudo cerrar la sesión.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Cerrar sesión
          </button>
        ) : (
          <Link className="account" href="/login">
            Iniciar sesión
          </Link>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </header>
  );
}
