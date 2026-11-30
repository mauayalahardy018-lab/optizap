"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
  Ruler,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import type { CatalogItem } from "./catalogItems";
import { formatFrameMeasurements, formatPriceMXN } from "./catalogItems";
import { ProductVisual } from "./ProductVisual";

interface ProductDetailModalProps {
  item: CatalogItem | null;
  onClose: () => void;
}

export function ProductDetailModal({ item, onClose }: ProductDetailModalProps) {
  if (!item) return null;

  const isFrame = item.kind === "frame";
  const sku = isFrame ? item.frame.sku : item.lens.sku;
  const name = isFrame ? item.frame.name : item.lens.name;
  const price = isFrame ? item.frame.price : item.lens.price;
  const stock = isFrame ? item.frame.stock : item.lens.stock;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        {/* Encabezado */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-600/20">
              {item.brand.name}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              {item.categoryLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* Visual e información principal */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <ProductVisual item={item} size="modal" />

            <div className="flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-xs text-slate-500">
                  <Tag className="h-3.5 w-3.5 text-sky-600" />
                  <span>SKU Oficial: {sku}</span>
                </div>
                <h2
                  id="modal-product-title"
                  className="mt-1 text-2xl font-bold text-slate-900"
                >
                  {name}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {item.brand.description}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Precio {isFrame ? "Armazón" : "por Mica Individual"}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    {stock} disponibles en clínica
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-slate-900">
                    {formatPriceMXN(price)}
                  </span>
                  <span className="text-xs font-medium text-slate-500">MXN</span>
                </div>
                {!isFrame && (
                  <p className="mt-1 text-xs text-slate-500">
                    Par estimado (OD + OI):{" "}
                    <strong className="text-slate-700">
                      {formatPriceMXN(price * 2)} MXN
                    </strong>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Ficha técnica detallada */}
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-900">
              <Ruler className="h-4 w-4 text-sky-600" />
              Especificaciones Técnicas y Medidas Milimétricas
            </h3>

            {isFrame ? (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Medidas (mm)
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-slate-900">
                    {formatFrameMeasurements(item.frame)}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Mica-Puente-Varilla
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Material
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                    {item.materialDisplay}
                  </span>
                  <span className="text-[10px] capitalize text-slate-400">
                    Tipo BD: {item.frame.material}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Altura de Mica
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-900">
                    {item.frame.lens_height_mm ?? "40.0"} mm
                  </span>
                  <span className="text-[10px] capitalize text-slate-400">
                    Género: {item.frame.gender}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Color Oficial
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                    {item.frame.color}
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Diseño Óptico
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold capitalize text-slate-900">
                    {item.lens.lens_type}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Material / Índice
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-slate-900">
                    {item.materialDisplay}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Diámetro (mm)
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-slate-900">
                    Ø {item.lens.diameter_mm} mm
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <span className="block text-[11px] text-slate-500">
                    Tratamientos
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold text-slate-900">
                    {item.lens.coatings.join(", ")}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {item.highlights.map((hl) => (
                <span
                  key={hl}
                  className="inline-flex items-center gap-1 rounded-md bg-sky-50/80 px-2.5 py-1 text-xs font-medium text-sky-800"
                >
                  <Sparkles className="h-3 w-3 text-sky-600" />
                  {hl}
                </span>
              ))}
            </div>
          </div>

          {/* Formulario de Agendar prueba en sucursal */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-sky-400" />
                <h3 className="text-base font-semibold">
                  Agendar prueba en sucursal
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Validación de traslapes GiST
              </span>
            </div>

            <Link href={"/citas?sku=" + encodeURIComponent(sku)} className="underline">Consultar horarios y reservar</Link>

          </div>
        </div>
      </div>
    </div>
  );
}
