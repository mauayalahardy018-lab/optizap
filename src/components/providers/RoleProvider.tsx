"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { AuthRegisterInput, UserProfile } from "@/types/database";
import {
  fetchCurrentUserProfile,
  FrontendApiError,
  getBrowserSupabaseClient,
  isSupabaseConfigured,
  loginApi,
  logoutApi,
  registerApi,
} from "./apiClient";

function useSession() {
  const [currentUser, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<"loading" | "guest" | "ready" | "error">(
    "loading",
  );
  const generation = useRef(0);
  const refreshSession = useCallback(async () => {
    const request = ++generation.current;
    try {
      const profile = await fetchCurrentUserProfile();
      if (request === generation.current) {
        setUser(profile);
        setStatus("ready");
      }
      return profile;
    } catch (err) {
      if (request === generation.current) {
        setUser(null);
        setStatus(
          err instanceof FrontendApiError && err.status === 401
            ? "guest"
            : "error",
        );
      }
      return null;
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      void refreshSession();
    };
    refresh();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") void navigator.serviceWorker.register("/sw.js").catch(()=>{});
    const client = getBrowserSupabaseClient();
    const listener = client?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        generation.current++;
        setUser(null);
        setStatus("guest");
      } else refresh();
    });
    // Server-side Auth writes cookies outside the browser SDK.
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("optizap-session")
        : null;
    if (channel)
      channel.onmessage = () => {
        setUser(null);
        setStatus("loading");
        refresh();
      };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      generation.current++;
      channel?.close();
      listener?.data.subscription.unsubscribe();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [refreshSession]);
  const broadcast = () => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("optizap-session");
    channel.postMessage("changed");
    channel.close();
  };
  async function signInWithPassword(email: string, password: string) {
    await loginApi({ email, password });
    broadcast();
    if (!(await refreshSession()))
      throw new Error("No se pudo verificar el perfil.");
  }
  async function registerWithPassword(input: AuthRegisterInput) {
    const result = await registerApi(input);
    if (!result.requires_email_confirmation) {
      broadcast();
      await refreshSession();
    }
    return result;
  }
  async function signOut() {
    await logoutApi();
    generation.current++;
    setUser(null);
    setStatus("guest");
    broadcast();
    window.location.replace("/login");
  }
  return {
    currentUser,
    activeRole: currentUser?.role,
    status,
    refreshSession,
    signInWithPassword,
    registerWithPassword,
    signOut,
    isSupabaseConfigured: isSupabaseConfigured(),
  };
}
const Context = createContext<ReturnType<typeof useSession> | null>(null);
export function RoleProvider({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const path = usePathname();
  const restricted = /^\/(dashboard|historial|citas)(?:\/|$)/.test(path);
  const role = session.activeRole;
  const denied =
    (["/dashboard/usuarios","/dashboard/inventario"].includes(path) && role !== "admin") ||
    (path === "/dashboard/caja" && role !== "admin" && role !== "vendedor") || (path === "/historial" && role === "vendedor");
  let content = children;
  if (restricted && !session.currentUser) {
    content =
      session.status === "loading" ? (
        <p>Verificando sesión…</p>
      ) : session.status === "guest" ? (
        <a href="/login">Inicia sesión para continuar</a>
      ) : (
        <p role="alert">
          No se pudo verificar la sesión.{" "}
          <button onClick={session.refreshSession}>Reintentar</button>
        </p>
      );
  } else if (restricted && denied) content = <p>Acceso restringido.</p>;
  return (
    <Context.Provider
      key={path === "/recuperar" ? path : (session.currentUser?.id ?? "guest") + ":" + role}
      value={session}
    >
      {content}
    </Context.Provider>
  );
}
export function useRole() {
  const value = useContext(Context);
  if (!value) throw new Error("Falta RoleProvider");
  return value;
}
