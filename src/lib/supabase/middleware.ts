import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "../../types/database";
import { AUTH_CACHE_HEADERS, readServerSupabaseConfig } from "./config";

export async function updateSession(request: NextRequest) {
  const canonical = process.env.SITE_URL ? new URL(process.env.SITE_URL) : null;
  const config = readServerSupabaseConfig();
  let response = NextResponse.next({ request });
  const path = request.nextUrl.pathname.replace(/\/+$/, "");
  const restricted = /^\/(dashboard|historial|citas)(?:\/|$)/.test(path);
  function finish(result: NextResponse) {
    response.cookies.getAll().forEach(cookie => result.cookies.set(cookie));
    Object.entries(AUTH_CACHE_HEADERS).forEach(([key,value]) => result.headers.set(key,value));
    result.headers.set("Vary","Cookie");
    return result;
  }
  const unavailable = () => finish(new NextResponse("No se pudo verificar la sesión.", { status: 503 }));
  if (!config) return restricted ? unavailable() : response;
  const supabase = createServerClient<Database>(config.url,config.key,{
    cookieOptions: { path: "/", sameSite: "lax" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values,headers) {
        values.forEach(({name,value}) => request.cookies.set(name,value));
        const previousCookies = response.cookies.getAll();
        const previousHeaders = new Headers(response.headers);
        response = NextResponse.next({ request });
        previousCookies.forEach(cookie => response.cookies.set(cookie));
        values.forEach(({name,value,options}) => response.cookies.set(name,value,options));
        // SSR may deliver the cache headers only on its first cookie write.
        for (const key of ["cache-control","expires","pragma"]) {
          const value = previousHeaders.get(key);
          if (value) response.headers.set(key,value);
        }
        Object.entries(headers).forEach(([key,value]) => response.headers.set(key,value));
      },
    },
    global: { fetch: (input,init) => fetch(input,{ ...init, cache: "no-store" }) },
  });
  // getUser verifies with Auth and lazily refreshes expired access tokens.
  // It never authorizes from the unverified user object stored in a cookie.
  const { data, error } = await supabase.auth.getUser();
  if (restricted) {
    if (error && error.name !== "AuthSessionMissingError" && ![400,401,403].includes(error.status ?? 0)) return unavailable();
    if (!data.user || data.user.is_anonymous) {
      const login = new URL("/login", canonical?.origin ?? request.url);
      login.searchParams.set("next",path + request.nextUrl.search);
      return finish(NextResponse.redirect(login));
    }
    const profile = await supabase.from("profiles").select("role").eq("id",data.user.id).maybeSingle();
    if (profile.error) return unavailable();
    if (!profile.data || (["/dashboard/usuarios","/dashboard/inventario"].includes(path) && profile.data.role !== "admin") ||
        (path === "/dashboard/caja" && !["admin","vendedor"].includes(profile.data.role)) || (path === "/historial" && profile.data.role === "vendedor")) {
      return finish(new NextResponse("Acceso restringido.", { status: 403 }));
    }
    return finish(response);
  }
  if (request.cookies.getAll().some(c => c.name.startsWith("sb-") && c.name.includes("auth-token")) || response.cookies.getAll().length) {
    Object.entries(AUTH_CACHE_HEADERS).forEach(([key,value]) => response.headers.set(key,value));
    response.headers.set("Vary","Cookie");
  }
  return response;
}
