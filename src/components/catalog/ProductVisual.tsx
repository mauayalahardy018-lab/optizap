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
  return (
    <div className={"product-photo " + size}>
      {url && url !== failed && /^(https:\/\/|\/(?!\/))/.test(url) ? (
        <img src={url} alt={product.name} onError={() => setFailed(url)} />
      ) : (
        <span>Fotografía pendiente</span>
      )}
    </div>
  );
}
