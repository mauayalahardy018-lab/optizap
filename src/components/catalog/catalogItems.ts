import type {
  Brand,
  CatalogProduct,
  Frame,
  Lens,
  Tables,
} from "@/types/database";

export type CatalogProductCategory =
  | "armazones_oftalmicos"
  | "lentes_sol"
  | "micas_tratamientos";

export interface CatalogFrameItem {
  kind: "frame";
  categoryLabel:
    | "Armazones oftálmicos"
    | "Lentes de sol"
    | "Armazón sin clasificar";
  categoryKey: "armazones_oftalmicos" | "lentes_sol";
  materialDisplay: string;
  accentHex: string;
  lensTintHex?: string;
  highlights: string[];
  frame: Frame;
  brand: Brand;
}

export interface CatalogLensItem {
  kind: "lens";
  categoryLabel: "Micas/Tratamientos";
  categoryKey: "micas_tratamientos";
  materialDisplay: string;
  accentHex: string;
  highlights: string[];
  lens: Lens;
  brand: Brand;
}

export type CatalogItem = CatalogFrameItem | CatalogLensItem;

const FRAME_MATERIAL_LABELS: Record<Frame["material"], string> = {
  acetato: "Acetato",
  metal: "Metal",
  titanio: "Titanio",
  tr90: "TR90",
  mixto: "Mixto",
};

const LENS_MATERIAL_LABELS: Record<Lens["material"], string> = {
  cr39: "Polímero Óptico CR-39",
  policarbonato: "Policarbonato Alta Resistencia",
  trivex: "Trivex",
  alto_indice: "Alto índice",
  mineral: "Cristal Mineral Templado",
};

export function catalogProductToItem(
  product: CatalogProduct,
  kind: "frames" | "lenses",
): CatalogItem {
  if (kind === "lenses" || "lens_type" in product) {
    const lens = product as Lens & { brand: Brand };
    return {
      kind: "lens",
      categoryKey: "micas_tratamientos",
      categoryLabel: "Micas/Tratamientos",
      materialDisplay: `${LENS_MATERIAL_LABELS[lens.material] ?? lens.material} ${lens.refractive_index.toFixed(2)}`,
      accentHex: lens.lens_type === "progresivo" ? "#0369a1" : "#0d9488",
      highlights:
        lens.coatings.length > 0
          ? lens.coatings
          : [
              `Diseño ${lens.lens_type}`,
              `Índice ${lens.refractive_index.toFixed(2)}`,
              `Diámetro Ø ${lens.diameter_mm} mm`,
            ],
      lens,
      brand: lens.brand,
    };
  }

  const frame = product as Tables<"frames"> & { brand: Brand };
  const isSolar = frame.segment === "solar";
  return {
    kind: "frame",
    categoryKey: isSolar ? "lentes_sol" : "armazones_oftalmicos",
    categoryLabel:
      frame.segment === null
        ? "Armazón sin clasificar"
        : isSolar
          ? "Lentes de sol"
          : "Armazones oftálmicos",
    materialDisplay: FRAME_MATERIAL_LABELS[frame.material] ?? frame.material,
    accentHex: isSolar ? "#0284c7" : "#1e293b",
    lensTintHex: isSolar ? "rgba(2, 132, 199, 0.30)" : undefined,
    highlights: [
      `Color: ${frame.color}`,
      `Medidas: ${frame.lens_width_mm}-${frame.bridge_width_mm}-${frame.temple_length_mm} mm`,
    ],
    frame,
    brand: frame.brand,
  };
}

export function formatPriceMXN(price: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(price);
}

export function formatFrameMeasurements(
  frame: Pick<Frame, "lens_width_mm" | "bridge_width_mm" | "temple_length_mm">,
): string {
  return `${frame.lens_width_mm}-${frame.bridge_width_mm}-${frame.temple_length_mm}`;
}
