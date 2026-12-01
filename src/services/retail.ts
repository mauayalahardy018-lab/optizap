import { parse as csvParse } from "csv-parse/sync";
import {
  boolean,
  decimal,
  fail,
  found,
  invalid,
  number,
  nullable,
  parse,
  requireProfile,
  ServiceError,
  text,
  uuid,
  type Client,
} from "./core";
import { productKind } from "./catalog";
import type { InventoryAdjustment, Json, SaleItem } from "../types/database";

export async function terminalPaymentAvailability(db: Client) {
  await requireProfile(db, ["admin", "vendedor"]);
  const {error} = await db.from("sales").select("terminal_reference").limit(0);
  if (error?.code === "42703") return {available: false};
  fail(error);
  return {available: true};
}

export async function checkout(db: Client, input: unknown) {
  await requireProfile(db, ["admin", "vendedor"]);
  const sale = parse<{ id: string; items: SaleItem[]; terminal_reference?: string }>(
    input,
    {
      id: uuid,
      terminal_reference: value => {
        if (typeof value !== "string" || !/^[A-Za-z0-9-]{4,12}$/.test(value)) invalid("Revisa el folio de aprobación de la terminal.");
        return value;
      },
      items: (value) => {
        if (!Array.isArray(value) || value.length < 1 || value.length > 100)
          invalid("Incluye de 1 a 100 artículos.");
        return value.map((row) =>
          parse<SaleItem>(
            row,
            {
              id: uuid,
              kind: productKind,
              quantity: number(1, 999, true),
              price: decimal(0, 9999999999.99),
            },
            ["id", "kind", "quantity", "price"],
          ),
        );
      },
    },
    ["id", "items"],
  );
  const result = await db.rpc("checkout", {
    p_id: sale.id,
    p_items: sale.items,
    ...(sale.terminal_reference && {p_terminal_reference: sale.terminal_reference}),
  });
  fail(result.error);
  const { request_items, ...receipt } = found(result.data);
  return receipt;
}
export async function receiptById(db: Client, id: string) {
  await requireProfile(db, ["admin", "vendedor"]);
  uuid(id, "folio");
  const result = await db
    .from("sales")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  fail(result.error);
  const {request_items, ...receipt} = found(result.data);
  return receipt;
}
export async function recentSales(db: Client) {
  await requireProfile(db, ["admin", "vendedor"]);
  const result = await db
    .from("sales")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  fail(result.error);
  return (result.data ?? []).map(({request_items, ...receipt}) => receipt);
}
export async function adjustStock(
  db: Client,
  kind: string,
  id: string,
  input: unknown,
) {
  await requireProfile(db, ["admin"]);
  uuid(id, "id");
  const { updated_at, ...changes } = parse<InventoryAdjustment>(
    input,
    {
      updated_at: text(64),
      barcode: nullable(text(100)),
      image_url: nullable((value, key) => {
        const url = text(2000)(value, key) as string;
        if (/^\/catalogo\/[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png|avif)$/i.test(url)) return url;
        if (!URL.canParse(url) || new URL(url).protocol !== "https:") {
          invalid("Usa una URL HTTPS o una fotografía de /catalogo/.");
        }
        return url;
      }),
      price: decimal(0, 9999999999.99),
      stock: number(0, 2147483647, true),
      is_active: boolean,
    },
    ["updated_at", "price", "stock", "is_active"],
  );
  const result = await db
    .from(productKind(kind))
    .update(changes)
    .eq("id", id)
    .eq("updated_at", updated_at)
    .select("*")
    .maybeSingle();
  fail(result.error);
  if (!result.data)
    throw new ServiceError(
      "CONFLICT",
      "Otro operador modificó el artículo. Recarga y revisa los valores.",
      409,
    );
  return result.data;
}
export async function importInventory(db: Client, input: unknown) {
  await requireProfile(db, ["admin"]);
  const params = parse<{ csv: string; preview: boolean }>(
    input,
    { csv: text(60000), preview: boolean },
    ["csv", "preview"],
  );
  let rows: Record<string, string>[];
  try {
    rows = csvParse(params.csv, {
      bom: true,
      columns: (headers: string[]) => {
        if (new Set(headers).size !== headers.length) throw new Error();
        return headers;
      },
      trim: true,
      skip_empty_lines: true,
    });
  } catch {
    invalid("CSV inválido. Revisa las comas, comillas y encabezados.");
  }
  if (rows.length < 1 || rows.length > 100)
    invalid("Cada lote debe contener de 1 a 100 filas.");
  const cleaned = rows.map((row) => {
    productKind(row.kind);
    if (
      !row.brand_slug ||
      !row.sku ||
      !row.name ||
      !/^\d+$/.test(row.stock) ||
      !/^\d+(\.\d{1,2})?$/.test(row.price)
    )
      invalid(
        "Cada fila requiere marca, SKU, nombre, stock entero y precio MXN.",
      );
    return Object.fromEntries(
      Object.entries(row)
        .filter(([, value]) => value !== "")
        .map(([k, v]) => [k, k === "coatings" ? v.split("|") : v]),
    );
  });
  const result = await db.rpc("import_stock", {
    p_rows: cleaned as Json,
    p_preview: params.preview,
  });
  fail(result.error);
  return found(result.data);
}
