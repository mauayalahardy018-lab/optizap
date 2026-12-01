"use client";
import { useEffect, useRef, useState } from "react";
import {
  fetchCatalogProductsApi,
  FrontendApiError,
  readPages,
  requestJson,
} from "@/components/providers/apiClient";
import { useRole } from "@/components/providers/RoleProvider";
import { useResource } from "@/components/providers/useResource";
import { PrintSlip } from "@/components/PrintSlip";
import type { ProductKind, SaleItem, SaleReceipt, TerminalPaymentAvailability } from "@/types/database";

type Item = SaleItem & { name: string; sku: string; barcode: string | null };
type Draft = { id: string; items: Item[]; pending: boolean; card?: boolean; reference?: string };
const newDraft = (): Draft => ({
  id: crypto.randomUUID(),
  items: [],
  pending: false,
});
const money = (v: number) =>
  v.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const history = () => requestJson<SaleReceipt[]>("/api/sales");
const terminalAvailability = () => requestJson<TerminalPaymentAvailability>("/api/sales/terminal");
const snapshotKey = "optizap-public-products-v1";
async function loadItems() {
  const groups = await Promise.all(
    (["frames", "lenses"] as ProductKind[]).map(async (kind) => {
      const rows = await readPages((offset) =>
        fetchCatalogProductsApi(kind, { limit: 100, offset }),
      );
      return rows.map((p) => ({
        kind,
        id: p.id,
        price: p.price,
        sku: p.sku,
        barcode: p.barcode,
        name: p.name,
        quantity: 1,
      }));
    }),
  );
  const items = groups.flat();
  localStorage.setItem(
    snapshotKey,
    JSON.stringify({ at: new Date().toISOString(), items }),
  );
  return items;
}
function Ticket({ sale }: { sale: SaleReceipt }) {
  return (
    <PrintSlip
      title="Ticket de venta"
      lines={[
        "Folio " + sale.id,
        new Date(sale.created_at).toLocaleString("es-MX", {
          timeZone: "America/Mexico_City",
        }),
        ...sale.items.map(
          (p) =>
            p.quantity +
            " × " +
            p.sku +
            " " +
            p.name +
            " · " +
            money(p.price) +
            " c/u",
        ),
        ...(sale.terminal_reference ? ["Pago con tarjeta · Terminal bancaria", "Aprobación " + sale.terminal_reference] : []),
        "Total MXN " + money(sale.total),
      ]}
    />
  );
}
export default function CashPage() {
  const { currentUser } = useRole();
  return (
    currentUser && <Cashier key={currentUser.id} userId={currentUser.id} />
  );
}
function Cashier({ userId }: { userId: string }) {
  const key = "optizap-cart-v1:" + userId;
  const pendingPrefix = key + ":pending:";
  const [lookup, setLookup] = useState("");
  async function findReceipt() {
    try {
      setReceipt(
        await requestJson<SaleReceipt>(
          "/api/sales/" + encodeURIComponent(lookup.trim()),
        ),
      );
      setMessage("");
    } catch (err) {
      setReceipt(null);
      setMessage((err as Error).message);
    }
  }
  const [draft, setDraft] = useState<Draft | null>(null),
    [sku, setSku] = useState(""),
    [kind, setKind] = useState(""),
    [message, setMessage] = useState("");
  const [cached, setCached] = useState<Item[]>([]),
    [version, refresh] = useState(0),
    [receipt, setReceipt] = useState<SaleReceipt | null>(null),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const terminal = useResource(terminalAvailability, version);
  const catalog = useResource(loadItems, version),
    sales = useResource(history, version);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      const pendingKey = Object.keys(localStorage).find((k) =>
        k.startsWith(pendingPrefix),
      );
      const pending = pendingKey && localStorage.getItem(pendingKey);
      setDraft(
        pending ? JSON.parse(pending) : saved ? JSON.parse(saved) : newDraft(),
      );
      const snapshot = localStorage.getItem(snapshotKey);
      if (snapshot) setCached(JSON.parse(snapshot).items);
    } catch {
      setMessage("El almacenamiento de la terminal no está disponible.");
    }
    const online = () => refresh((v) => v + 1);
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [key]);
  function keep(d: Draft) {
    sessionStorage.setItem(key, JSON.stringify(d));
    setDraft(d);
  }
  function add() {
    if (!draft || draft.pending) return;
    const matches = (catalog.data ?? cached).filter(
      (p) =>
        (p.sku === sku.trim() || p.barcode === sku.trim()) &&
        (!kind || kind === p.kind),
    );
    if (matches.length !== 1) {
      setMessage(
        matches.length
          ? "Selecciona armazón o mica para este SKU."
          : "SKU no encontrado.",
      );
      return;
    }
    const product = matches[0],
      line = draft.items.find(
        (p) => p.id === product.id && p.kind === product.kind,
      );
    if (
      (line && line.quantity >= 999) ||
      (!line && draft.items.length >= 100)
    ) {
      setMessage("Se alcanzó el límite de la venta.");
      return;
    }
    keep({
      ...draft,
      reference: "",
      items: line
        ? draft.items.map((p) =>
            p === line ? { ...p, quantity: p.quantity + 1 } : p,
          )
        : [...draft.items, { ...product }],
    });
    setMessage("");
    setSku("");
    input.current?.focus();
  }
  async function submit() {
    if (!draft || !draft.items.length || lock.current) return;
    if (draft.card && !/^[A-Za-z0-9-]{4,12}$/.test(draft.reference ?? "")) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      localStorage.setItem(
        pendingPrefix + draft.id,
        JSON.stringify({ ...draft, pending: true }),
      );
      keep({ ...draft, pending: true });
      const sale = await requestJson<SaleReceipt>("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          id: draft.id,
          ...(draft.card && {terminal_reference: draft.reference}),
          items: draft.items.map(({ id, kind, quantity, price }) => ({
            id,
            kind,
            quantity,
            price,
          })),
        }),
      });
      setReceipt(sale);
      keep(newDraft());
      localStorage.removeItem(pendingPrefix + draft.id);
      refresh((v) => v + 1);
      setMessage("Venta registrada.");
    } catch (err) {
      if (err instanceof FrontendApiError && [400, 409].includes(err.status)) {
        localStorage.removeItem(pendingPrefix + draft.id);
        keep({ ...draft, pending: false });
        refresh((v) => v + 1);
        setMessage(
          err.message + (draft.card ? " Revisa y concilia el comprobante bancario antes de modificar la venta. El cobro ya fue aprobado en la terminal." : " Retira y vuelve a escanear las líneas afectadas."),
        );
      } else
        setMessage(
          "Venta pendiente de verificación. Reintenta con el mismo folio cuando vuelva la conexión.",
        );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="operation">
      <h1>Caja</h1>
      {catalog.error && (
        <p role="status">
          Catálogo local de última consulta. El servidor verificará precio y
          existencias.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label>
          SKU o código de barras
          <input
            ref={input}
            autoFocus
            autoComplete="off"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </label>
        <label>
          Tipo
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Ambos</option>
            <option value="frames">Armazón</option>
            <option value="lenses">Mica</option>
          </select>
        </label>
        <button disabled={!draft || draft.pending || busy}>Agregar SKU</button>
      </form>
      {draft && (
        <section>
          <h2>Venta en curso</h2>
          {draft.items.map((p) => (
            <div key={p.kind + p.id}>
              {p.quantity} × {p.sku} · {p.name} · {money(p.price)}
              <button
                disabled={draft.pending || busy}
                onClick={() =>
                  keep({ ...draft, reference: "", items: draft.items.filter((i) => i !== p) })
                }
              >
                Quitar {p.sku}
              </button>
            </div>
          ))}
          <p>
            Total MXN{" "}
            {money(draft.items.reduce((n, p) => n + p.price * p.quantity, 0))}
          </p>
          <label>Forma de cobro
            <select value={draft.card ? "terminal" : "general"} disabled={busy || draft.pending}
              onChange={e => keep({...draft, card: e.target.value === "terminal", reference: ""})}>
              <option value="general">Venta cobrada sin terminal</option>
              <option value="terminal" disabled={!terminal.data?.available}>Tarjeta · Terminal bancaria</option>
            </select>
          </label>
          {draft.card && <>
            <p>Ingresa el total en la terminal bancaria. Cuando indique «Aprobada», captura el folio del comprobante.</p>
            <label>Folio de aprobación
              <input value={draft.reference ?? ""} maxLength={12} autoComplete="off" placeholder="Ej. 004821"
                disabled={busy || draft.pending}
                onChange={e => keep({...draft, reference: e.target.value.trim()})} />
            </label>
            <small>Usa de 4 a 12 letras, números o guiones del folio.</small>
          </>}
          <button disabled={!draft.items.length || busy || (!!draft.card && !/^[A-Za-z0-9-]{4,12}$/.test(draft.reference ?? ""))} onClick={submit}>
            {draft.pending
              ? "Verificar venta pendiente"
              : draft.card ? "Registrar cobro aprobado con tarjeta" : "Registrar venta cobrada"}
          </button>
        </section>
      )}
      <p role="status">{message}</p>
      {receipt && <Ticket sale={receipt} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void findReceipt();
        }}
      >
        <label>
          Folio de venta
          <input
            required
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
          />
        </label>
        <button>Buscar ticket</button>
      </form>
      <h2>Últimos tickets</h2>
      {sales.error && <p role="alert">{sales.error}</p>}
      {sales.data?.map((s) => (
        <article key={s.id}>
          {s.id} · {money(s.total)} <Ticket sale={s} />
        </article>
      ))}
    </main>
  );
}
