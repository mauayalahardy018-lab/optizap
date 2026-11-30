import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getSiteOrigin } from "@/services/auth";
import { RecoveryForm } from "./RecoveryForm";

export default async function RecoverPage({ searchParams }: {
  searchParams: Promise<{ cambiar?: string }>;
}) {
  const site = new URL(getSiteOrigin());
  const changing = (await searchParams).cambiar === "1";
  if ((await headers()).get("host") !== site.host) {
    redirect(new URL(changing ? "/recuperar?cambiar=1" : "/recuperar", site).href);
  }
  return <RecoveryForm changing={changing} callback={new URL("/api/auth/callback", site).href} />;
}
