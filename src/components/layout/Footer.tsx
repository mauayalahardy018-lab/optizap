import Link from "next/link";
export function Footer() {
  return (
    <footer className="site-foot">
      <div className="og-wrap">
        <span>Visión OptiGold</span>
        <nav aria-label="Pie de página">
          <Link href="/catalogo">Catálogo</Link>
          <Link href="/registro">Crear cuenta</Link>
        </nav>
      </div>
    </footer>
  );
}
