import Link from "next/link";
import type { ReactNode } from "react";

export function BlogShell({
  children,
  eyebrow = "ZLab Blog",
  title,
  subtitle,
}: {
  children: ReactNode;
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(242,113,33,0.16), transparent 55%), radial-gradient(ellipse 55% 35% at 0% 40%, rgba(61,184,255,0.07), transparent 45%), linear-gradient(#0a0f16, #0c1118 40%, #0a1018)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.28]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse 70% 55% at 50% 0%, black, transparent)",
        }}
      />

      <div className="relative mx-auto max-w-3xl px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3.5 py-1.5 text-sm text-slate-200 transition hover:border-white/25 hover:bg-black/50"
          >
            → بازگشت به محصولات
          </Link>
          <Link
            href="/blogs"
            className="text-sm text-slate-400 transition hover:text-[#f27121]"
          >
            همه مقالات
          </Link>
        </div>

        <header className="text-center" dir="rtl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.32em] text-[#f27121]">
            {eyebrow}
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-slate-400">
              {subtitle}
            </p>
          ) : null}
        </header>

        <div className="mt-12" dir="rtl">
          {children}
        </div>
      </div>
    </div>
  );
}
