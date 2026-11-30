"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Product } from "@/lib/products";
import {
  ProductScene,
  type ExplodeMode,
} from "@/components/viewer/ProductScene";
import { AMR_PARTS } from "@/components/amr/partInfo";

export function ProductDetail({ product }: { product: Product }) {
  const [explodeMode, setExplodeMode] = useState<ExplodeMode>("auto");
  const [highlightedPartId, setHighlightedPartId] = useState<string | null>(
    null,
  );
  const [glassMode, setGlassMode] = useState(false);
  const isAmr = product.viewer === "amr";
  const isExploded = explodeMode === "open";

  const partChips = useMemo(() => {
    if (isAmr) {
      return AMR_PARTS.filter((p) =>
        [
          "Top_Tray",
          "Battery_Pack",
          "Main_Control_PCB",
          "LiDAR_",
          "Drive_Wheel",
          "Emergency_Stop",
        ].includes(p.id),
      );
    }
    return (product.parts ?? []).slice(0, 6);
  }, [isAmr, product.parts]);

  const uiHover = useMemo(() => {
    if (!highlightedPartId) return null;
    const part = partChips.find((p) => p.id === highlightedPartId);
    return part
      ? { title: part.title, description: part.description }
      : null;
  }, [highlightedPartId, partChips]);

  const toggleExplode = () => {
    setHighlightedPartId(null);
    setExplodeMode((prev) => (prev === "open" ? "closed" : "open"));
  };

  const setAuto = () => {
    setHighlightedPartId(null);
    setExplodeMode("auto");
  };

  return (
    <div
      className={`flex h-dvh w-full flex-col overflow-hidden ${
        isAmr ? "bg-[#080d14]" : "bg-[#0c1118]"
      }`}
    >
      <header className="relative z-20 shrink-0 border-b border-white/10 bg-[#080d14] px-5 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3" dir="rtl">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-sm text-slate-200 transition hover:border-white/25 hover:bg-black/50"
            >
              → بازگشت
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.24em] text-[#f27121]">
                {product.category}
              </p>
              <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                {product.titleFa}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {product.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/15 bg-black/25 px-2.5 py-1 text-[11px] text-slate-300"
              >
                {tag}
              </span>
            ))}
            <a
              href={product.zlabUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-sm text-[#f27121] transition hover:border-[#f27121]/40 sm:inline-flex"
            >
              صفحه ZLab
            </a>
          </div>
        </div>

        <p
          className="mx-auto mt-2 max-w-6xl text-xs leading-5 text-slate-400 sm:text-sm"
          dir="rtl"
        >
          {product.descriptionFa}
        </p>
      </header>

      <div className="relative min-h-0 flex-1">
        {isAmr ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] opacity-70"
            style={{
              background:
                "radial-gradient(ellipse 70% 55% at 50% 48%, rgba(242,113,33,0.14), transparent 62%), radial-gradient(ellipse 50% 40% at 80% 20%, rgba(56,120,180,0.12), transparent 55%)",
            }}
          />
        ) : null}

      <ProductScene
        product={product}
        explodeMode={explodeMode}
        highlightedPartId={highlightedPartId}
        uiHover={uiHover}
        glassMode={glassMode}
      />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#080d14] via-[#080d14]/70 to-transparent px-5 pb-5 pt-16 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3">
            {isExploded && partChips.length > 0 ? (
              <div
                className="pointer-events-auto flex max-w-3xl flex-wrap justify-center gap-2"
                dir="rtl"
              >
                {partChips.map((part) => {
                  const active = highlightedPartId === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onMouseEnter={() => setHighlightedPartId(part.id)}
                      onMouseLeave={() => setHighlightedPartId(null)}
                      onFocus={() => setHighlightedPartId(part.id)}
                      onBlur={() => setHighlightedPartId(null)}
                      className={`rounded-full border px-3 py-1.5 text-[11px] backdrop-blur-sm transition ${
                        active
                          ? "border-[#f27121] bg-[#f27121]/35 text-white shadow-md shadow-[#f27121]/25"
                          : "border-[#f27121]/35 bg-[#f27121]/10 text-[#ffb07a] hover:border-[#f27121]/70 hover:bg-[#f27121]/25 hover:text-white"
                      }`}
                    >
                      {part.title}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={toggleExplode}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium backdrop-blur-md transition ${
                  isExploded
                    ? "border-[#f27121]/60 bg-[#f27121] text-white shadow-lg shadow-[#f27121]/25"
                    : "border-white/15 bg-white/10 text-white hover:border-[#f27121]/45 hover:bg-[#f27121]/20"
                }`}
              >
                <span
                  aria-hidden
                  className={`inline-block h-2 w-2 rounded-full ${
                    isExploded ? "bg-white" : "bg-[#f27121]"
                  }`}
                />
                {isExploded ? "بستن قطعات" : "جدا کردن قطعات"}
              </button>

              <button
                type="button"
                onClick={setAuto}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm backdrop-blur-md transition ${
                  explodeMode === "auto"
                    ? "border-sky-400/40 bg-sky-400/15 text-sky-100"
                    : "border-white/12 bg-black/30 text-slate-300 hover:border-white/25"
                }`}
              >
                انیمیشن خودکار
              </button>

              {isAmr ? (
                <button
                  type="button"
                  onClick={() => setGlassMode((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm backdrop-blur-md transition ${
                    glassMode
                      ? "border-cyan-300/50 bg-cyan-400/20 text-cyan-50 shadow-lg shadow-cyan-500/15"
                      : "border-white/12 bg-black/30 text-slate-300 hover:border-cyan-300/35 hover:bg-cyan-400/10"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`inline-block h-2.5 w-2.5 rounded-sm border ${
                      glassMode
                        ? "border-cyan-100/80 bg-cyan-200/35"
                        : "border-slate-400/70 bg-white/10"
                    }`}
                  />
                  {glassMode ? "خروج از شیشه‌ای" : "نمای شیشه‌ای"}
                </button>
              ) : null}
            </div>

            <p className="text-center text-sm text-slate-300/90">
              {isExploded
                ? "روی نام قطعات هاور کنید تا در مدل مشخص شوند · درگ برای چرخش"
                : "روی قطعات هاور کنید · درگ برای چرخش دور محصول"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
