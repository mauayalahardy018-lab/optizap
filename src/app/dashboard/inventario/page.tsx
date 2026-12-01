"use client";
import { useCallback, useState } from "react";
import {
  fetchCatalogProductsApi,
  requestJson,
} from "@/components/providers/apiClient";
import { useResource } from "@/components/providers/useResource";
import type {
  ImportSummary,
  InventoryAdjustment,
  ProductKind,
  CatalogProduct,
} from "@/types/database";

function EditProduct({
  p,
  kind,
  reload,
}: {
  p: CatalogProduct;
  kind: ProductKind;
  reload: () => void;
}) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget);
        const barcode = String(v.get("barcode") ?? "").trim() || null;
        const photo = String(v.get("image_url") ?? "").trim() || null;
        setMessage("");
        setBusy(true);
        try {
          await requestJson("/api/inventory/" + kind + "/" + p.id, {
            method: "PATCH",
            body: JSON.stringify({
              price: Number(v.get("price")),
              stock: Number(v.get("stock")),
              is_active: v.has("active"),
              updated_at: p.updated_at,
              ...(barcode !== (p.barcode ?? null) && { barcode }),
              ...(photo !== (p.image_url ?? null) && { image_url: photo }),
            } satisfies InventoryAdjustment),
          });
          reload();
        } catch (err) {
          setMessage((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <strong>
        {p.sku} · {p.brand.name} {p.name}
      </strong>
      <label>
        Precio MXN
        <input
          name="price"
          type="number"
          required
          min="0"
          step=".01"
          defaultValue={p.price}
        />
      </label>
      <label>
        Existencias
        <input
          name="stock"
          type="number"
          min="0"
          required
          defaultValue={p.stock}
        />
      </label>
      <label>
        Código de barras
        <input name="barcode" maxLength={100} defaultValue={p.barcode ?? ""} />
      </label>
      <label>
        Fotografía del modelo
        <input
          name="image_url"
          maxLength={2000}
          list="catalog-photos"
          defaultValue={p.image_url ?? ""}
          placeholder="https://… o /catalogo/…"
        />
      </label>
      <label>
        <input type="checkbox" name="active" defaultChecked={p.is_active} />{" "}
        Activo
      </label>
      <button disabled={busy}>Guardar</button>
      <p role="status">{message}</p>
    </form>
  );
}
export default function Inventory() {
  const [kind, setKind] = useState<ProductKind>("frames"),
    [search, setSearch] = useState(""),
    [offset, setOffset] = useState(0),
    [version, setVersion] = useState(0);
  const products = useResource(
    useCallback(
      () =>
        fetchCatalogProductsApi(kind, {
          include_inactive: true,
          search,
          offset,
          limit: 20,
        }),
      [kind, search, offset],
    ),
    version,
  );
  const [csv, setCsv] = useState(""),
    [preview, setPreview] = useState<ImportSummary | null>(null),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(dry: boolean) {
    setBusy(true);
    setMsg("");
    try {
      const r = await requestJson<ImportSummary>("/api/inventory/import", {
        method: "POST",
        body: JSON.stringify({ csv, preview: dry }),
      });
      setPreview(dry ? r : null);
      if (!dry) {
        setCsv("");
        setVersion((v) => v + 1);
      }
      setMsg(
        (dry ? "Vista previa" : "Importado") +
          ": " +
          r.products +
          " modelos, " +
          r.units +
          " unidades, valor MXN " +
          r.value_mxn,
      );
    } catch (err) {
      setPreview(null);
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="operation">
      <h1>Administrar inventario</h1>
      <section>
        <h2>Alta de productos desde CSV</h2>
        <p>
          Usa una marca registrada y su slug. Cada lote admite hasta 100
          productos nuevos.
        </p>
        <a href="/inventario-armazones.csv" download>
          Plantilla de armazones
        </a>{" "}
        ·{" "}
        <a href="/inventario-micas.csv" download>
          Plantilla de micas
        </a>
        <label>
          Archivo CSV
          <input
            type="file"
            disabled={busy}
            accept=".csv,text/csv"
            onChange={async (e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              setCsv("");
              setPreview(null);
              setMsg("");
              if (!file) return;
              if (file.size > 60000) {
                setMsg("Divide el archivo en lotes menores de 60 KB.");
                return;
              }
              setBusy(true);
              try {
                setCsv(await file.text());
              } catch {
                setMsg("No se pudo leer el archivo CSV. Selecciónalo de nuevo.");
              } finally {
                setBusy(false);
                input.value = "";
              }
            }}
          />
        </label>
        <label>
          Contenido CSV
          <textarea
            disabled={busy}
            value={csv}
            onChange={(e) => {
              setCsv(e.target.value);
              setPreview(null);
              setMsg("");
            }}
          />
        </label>
        <button disabled={!csv || busy} onClick={() => void run(true)}>
          Validar lote
        </button>
        <button disabled={!preview || busy} onClick={() => void run(false)}>
          Aplicar lote
        </button>
        <p role="status">{msg}</p>
      </section>
      <h2>Productos y existencias</h2>
      <datalist id="catalog-photos">
        {[
          "/catalogo/airdrop.webp",
          "/catalogo/aviator.webp",
          "/catalogo/clubmaster.webp",
          "/catalogo/drivesafe.webp",
          "/catalogo/eyezen.webp",
          "/catalogo/ft5401.webp",
          "/catalogo/holbrook.webp",
          "/catalogo/jameson.webp",
          "/catalogo/po0714.webp",
          "/catalogo/po3007vm.webp",
          "/catalogo/smartlife.webp",
          "/catalogo/surface-plate.webp",
          "/catalogo/varilux.webp",
        ].map((path) => (
          <option key={path} value={path} />
        ))}
      </datalist>
      <label>
        Tipo
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as ProductKind);
            setOffset(0);
          }}
        >
          <option value="frames">Armazones</option>
          <option value="lenses">Micas</option>
        </select>
      </label>
      <label>
        SKU o modelo
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setOffset(0);
          }}
        />
      </label>
      <button onClick={() => setVersion((v) => v + 1)}>Recargar</button>
      {products.error && <p role="alert">{products.error}</p>}
      {products.data?.items.map((p) => (
        <EditProduct
          key={p.id + p.updated_at}
          p={p}
          kind={kind}
          reload={() => setVersion((v) => v + 1)}
        />
      ))}
      {products.data?.total === 0 && <p>Sin productos.</p>}
      <button disabled={!offset} onClick={() => setOffset(offset - 20)}>
        Anterior
      </button>
      <button
        disabled={!products.data || offset + 20 >= products.data.total}
        onClick={() => setOffset(offset + 20)}
      >
        Siguiente
      </button>
    </main>
  );
}
