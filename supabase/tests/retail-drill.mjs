import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { chromium } from "playwright-core";

// Local PostgREST transport fixture. Stock, receipts, privileges and RPCs run in PostgreSQL.
export async function retailDrill(origin, cookieHeader, actor, connect) {
  const db = new PGlite({ extensions: { btree_gist } });
  let browser;
  try {
    await db.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;",
    );
    for (const name of (
      await readdir(new URL("../migrations/", import.meta.url))
    )
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await db.exec(
        await readFile(
          new URL("../migrations/" + name, import.meta.url),
          "utf8",
        ),
      );
    await db.query(
      "insert into auth.users(id,email) values ($1,'drill@example.test')",
      [actor],
    );
    const staffId = "00000000-0000-4000-8000-000000000002";
    await db.query("insert into auth.users(id,email) values ($1,$2)", [staffId, "recepcion@example.test"]);
    async function setRole(role) {
      await db.query("update public.profiles set role=$1 where id=$2", [
        role,
        actor,
      ]);
      connect(role, async (req, res, body) => {
        const url = new URL(req.url, origin),
          table = url.pathname.split("/").pop();
        if (
          !["import_stock", "checkout", "sales", "frames", "lenses", "profiles", "patients"].includes(
            table,
          )
        )
          return false;
        try {
          const data = await db.transaction(async (tx) => {
            await tx.exec("set local role authenticated");
            await tx.query(
              "select set_config('request.jwt.claim.sub',$1,true)",
              [actor],
            );
            if (table === "profiles") {
              const id = url.searchParams.get("id")?.slice(3);
              if (req.method === "PATCH") {
                const updated = await tx.query("update public.profiles set role=$1 where id=$2 returning *", [body.role, id]);
                return updated.rows[0] ?? null;
              }
              if (id) return (await tx.query("select * from public.profiles where id=$1", [id])).rows;
              const {rows} = await tx.query("select * from public.profiles order by created_at,id");
              res.setHeader("Content-Range", "0-" + (rows.length - 1) + "/" + rows.length);
              return rows;
            }
            if (table === "patients") {
              if (req.method === "POST") {
                const {rows} = await tx.query("insert into public.patients(full_name,birth_date,phone) values ($1,$2,$3) returning *", [body.full_name,body.birth_date,body.phone]);
                return rows[0];
              }
              const {rows} = await tx.query("select * from public.patients order by full_name,id");
              res.setHeader("Content-Range", rows.length ? "0-" + (rows.length - 1) + "/" + rows.length : "*/0");
              return rows;
            }
            if (table === "import_stock")
              return (
                await tx.query("select public.import_stock($1,$2) v", [
                  JSON.stringify(body.p_rows),
                  body.p_preview,
                ])
              ).rows[0].v;
            if (table === "checkout")
              return (
                await tx.query(
                  "select public.checkout($1,$2,$3) v",
                  [body.p_id, JSON.stringify(body.p_items), body.p_terminal_reference ?? null],
                )
              ).rows[0].v;
            if (table === "sales")
              return (
                await tx.query("select row_to_json(s) v from public.sales s")
              ).rows.map((r) => r.v);
            if (req.method === "PATCH") {
              const id = url.searchParams.get("id").slice(3),
                stamp = url.searchParams.get("updated_at").slice(3);
              const updated = await tx.query(
                "update public." +
                  table +
                  " set price=$1,stock=$2,is_active=$3, image_url=case when $6 then $7 else image_url end, barcode=case when $8 then $9 else barcode end where id=$4 and updated_at=$5 returning *",
                [body.price, body.stock, body.is_active, id, stamp, "image_url" in body, body.image_url ?? null, "barcode" in body, body.barcode ?? null],
              );
              return updated.rows[0] ?? null;
            }
            const rows = (
              await tx.query(
                "select to_jsonb(p)||jsonb_build_object('brand',to_jsonb(b)) v from public." +
                  table +
                  " p join public.brands b on p.brand_id=b.id",
              )
            ).rows.map((r) => r.v);
            res.setHeader(
              "Content-Range",
              rows.length
                ? "0-" + (rows.length - 1) + "/" + rows.length
                : "*/0",
            );
            return rows;
          });
          res.end(JSON.stringify(data));
        } catch (err) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({
              code: err.code,
              message: "fixture database error",
            }),
          );
        }
        return true;
      });
    }
    await setRole("admin");
    browser = await chromium.launch({
      executablePath: process.env.OPTIZAP_BROWSER_PATH || undefined,
    });
    const context = await browser.newContext();
    await context.addCookies(
      cookieHeader.split("; ").map((pair) => {
        const i = pair.indexOf("=");
        return {
          name: pair.slice(0, i),
          value: pair.slice(i + 1),
          url: origin,
        };
      }),
    );
    let page = await context.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/dashboard/usuarios");
    const recipient = page.getByRole("row").filter({hasText: "recepcion@example.test"});
    await recipient.getByRole("combobox").selectOption("vendedor");
    await recipient.getByText("Recepción / Ventas", {exact: true}).waitFor();
    assert.equal((await db.query("select role from public.profiles where id=$1", [staffId])).rows[0].role, "vendedor");
    await page.goto(origin + "/citas");
    await page.getByText("Registrar paciente o vincular cuenta", {exact: true}).click();
    await page.getByText(/No hay cuentas de cliente disponibles/).waitFor();
    assert.ok(await page.getByRole("button", {name: "Vincular", exact: true}).isDisabled());
    await page.getByLabel("Nombre completo", {exact: true}).fill("Paciente de ensayo");
    await page.getByRole("button", {name: "Registrar", exact: true}).click();
    await page.getByText("Paciente registrado.", {exact: true}).waitFor();
    assert.equal((await db.query("select count(*)::int total from public.patients where full_name=$1", ["Paciente de ensayo"])).rows[0].total, 1);
    await page.goto(origin + "/dashboard/inventario");
    await page.getByLabel("Archivo CSV").setInputFiles({
      name: "armazones.csv", mimeType: "text/csv",
      buffer: Buffer.from("kind,brand_slug,sku,barcode,name,material,shape,color,lens_width_mm,bridge_width_mm,temple_length_mm,price,stock\nframes,ray-ban,DRILL-1,0000142,Modelo ensayo,acetato,redondo,Negro,52,18,140,125,3"),
    });
    await page.getByRole("button", { name: "Validar lote" }).click();
    await page
      .getByText("Vista previa: 1 modelos, 3 unidades, valor MXN 375")
      .waitFor();
    await page.getByRole("button", { name: "Aplicar lote" }).click();
    await page.getByLabel("Precio MXN").fill("130");
    await page.getByLabel("Fotografía del modelo").fill("/catalogo/clubmaster.webp");
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await page.waitForFunction(
      () =>
        document.querySelector('input[name="price"]')?.defaultValue === "130",
    );
    assert.equal((await db.query("select image_url from public.frames where sku='DRILL-1'")).rows[0].image_url, "/catalogo/clubmaster.webp");
    await setRole("vendedor");
    await page.goto(origin + "/dashboard/caja");
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("optizap-public-products-v1"))?.items
          ?.length === 1,
    );
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const scan = page.getByLabel("SKU o código de barras");
    await scan.fill("0000142");
    await scan.press("Enter");
    await page.getByLabel("Forma de cobro").selectOption("terminal");
    assert.ok(await page.getByRole("button", {name: "Registrar cobro aprobado con tarjeta"}).isDisabled());
    await page.getByLabel("Folio de aprobación").fill("004821");
    await context.setOffline(true);
    await page.getByRole("button", {name: "Registrar cobro aprobado con tarjeta"}).click();
    await page.getByText(/Venta pendiente de verificación/).waitFor();
    await page.reload();
    await page
      .getByRole("heading", { name: "Consulta sin conexión" })
      .waitFor();
    await page.getByText(/DRILL-1 · Modelo ensayo/).waitFor();
    await context.setOffline(false);
    await page.close();
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/dashboard/caja");
    await page
      .getByRole("button", { name: "Verificar venta pendiente" })
      .click();
    await page.getByText("Venta registrada.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Ticket de venta" }).first().click();
    await page
      .getByRole("dialog")
      .getByText(/DRILL-1/)
      .waitFor();
    await page.getByRole("dialog").getByText("Aprobación 004821", {exact: true}).waitFor();
    const pdf = await page.pdf({
      width: "80mm",
      height: "130mm",
      printBackground: true,
    });
    assert.ok(pdf.length > 1000);
    const stock = (
      await db.query("select stock from public.frames where sku='DRILL-1'")
    ).rows[0].stock;
    const sales = (
      await db.query(
        "select count(*)::int n,sum(total) total,max(terminal_reference) reference from public.sales",
      )
    ).rows[0];
    assert.equal(stock, 2);
    assert.equal(sales.n, 1);
    assert.equal(sales.reference, "004821");
    assert.equal(Number(sales.total), 130);
  } finally {
    connect("cliente", null);
    await browser?.close();
    await db.close();
  }
}
