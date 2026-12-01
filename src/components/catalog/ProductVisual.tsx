"use client";
import { useState } from "react";
import type { CatalogItem } from "./catalogItems";
export function ProductVisual({
  item,
  size = "card",
}: {
  item: CatalogItem;
  size?: "card" | "modal";
}) {
  const product = item.kind === "frame" ? item.frame : item.lens;
  const [failed, setFailed] = useState<string | null>(null);
  const url = product.image_url;
  const illustration = url === "/catalogo/oz-demo-001.webp";
  return (
    <div className={"product-photo relative " + size}>
      {url && url !== failed && /^(https:\/\/|\/(?!\/))/.test(url) ? (
        <>
          <img src={url} alt={illustration ? "Ilustración de un armazón rectangular azul de prueba" : product.name} onError={() => setFailed(url)} />
          {illustration && <span className="absolute bottom-2 left-2 rounded bg-white px-2 py-1 text-xs">Ilustración de prueba</span>}
        </>
      ) : (
        <span>Fotografía pendiente</span>
      )}
    </div>
  );
}
