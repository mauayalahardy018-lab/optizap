import React from "react";
import { CatalogExplorer } from "@/components/catalog/CatalogExplorer";

export default async function CatalogoPage({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const { categoria } = await searchParams;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <CatalogExplorer initialCategory={categoria === "micas" ? "micas_tratamientos" : "all"} />
    </main>
  );
}
