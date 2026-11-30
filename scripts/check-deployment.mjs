import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const required =
  process.argv.includes("--required") ||
  process.argv.includes("--probe") ||
  ["production", "preview"].includes(process.env.VERCEL_ENV) ||
  process.env.OPTIZAP_REQUIRE_CONFIG === "1";
if (!required) process.exit(0);
function origin(name) {
  try {
    const url = new URL(process.env[name]);
    if (
      url.protocol !== "https:" ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      /localhost|tu-proyecto|example\.|<|127\.0\.0\.1/i.test(url.host)
    )
      throw Error();
    return url.origin;
  } catch {
    throw Error(
      name + " debe contener el origen HTTPS del entorno de despliegue.",
    );
  }
}
try {
  const supabase = origin("NEXT_PUBLIC_SUPABASE_URL"),
    site = origin("SITE_URL");
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  const legacy = key.split(".");
  let anon = false;
  try {
    anon =
      legacy.length === 3 &&
      JSON.parse(Buffer.from(legacy[1], "base64url")).role === "anon";
  } catch {}
  if (
    (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) && !anon) ||
    /reemplazar|example/i.test(key)
  )
    throw Error("Configura una clave publicable o anon válida.");
  if (process.argv.includes("--probe")) {
    const headers = { apikey: key };
    async function check(url, options, status) {
      const r = await fetch(url, {
        ...options,
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      if (r.status !== status)
        throw Error(
          "Respuesta inesperada en " + new URL(url).pathname + ": " + r.status,
        );
      return r;
    }
    const settings = await (
      await check(supabase + "/auth/v1/settings", { headers }, 200)
    ).json();
    if (
      !settings.external?.email ||
      settings.mailer_autoconfirm ||
      settings.disable_signup
    )
      throw Error("Revisa registro y confirmación de correo en Auth.");
    await check(
      supabase + "/rest/v1/frames?select=id,barcode&limit=0",
      { headers },
      200,
    );
    await check(site + "/api/me/profile", {}, 401);
    await check(site + "/dashboard/caja", {}, 307);
    await check(site + "/api/brands", {}, 200);
    console.log("Auth, catálogo y protecciones anónimas verificados.");
  }
  console.log("Configuración de despliegue válida.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
