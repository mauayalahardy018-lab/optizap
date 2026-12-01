import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getSiteOrigin } from "@/services/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { RecoveryForm } from "./RecoveryForm";

export default async function RecoverPage({ searchParams }: {
  searchParams: Promise<{ cambiar?: string; enlace?: string }>;
}) {
  const query = await searchParams;
  const site = new URL(getSiteOrigin());
  const changing = query.cambiar === "1";
  if ((await headers()).get("host") !== site.host) {
    redirect(new URL(changing ? "/recuperar?cambiar=1" : "/recuperar", site).href);
  }
  const session = changing ? await (await createServerSupabaseClient()).auth.getUser() : null;
  const canChange = changing && !!session?.data.user;
  return <RecoveryForm initialError={(changing && !canChange) || query.enlace === "invalido"
    ? "El enlace ya no es válido en este navegador. Solicita uno nuevo aquí." : ""} changing={canChange} />;
}
