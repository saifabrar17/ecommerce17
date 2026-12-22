"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PublicCampaignBanner } from "@/lib/store-types";
import { safeExternalHref } from "@/lib/store-utils";

interface HeroBannerProps {
  banners: PublicCampaignBanner[];
  inStockCount: number;
  preBookCount: number;
}

export function HeroBanner({
  banners,
  inStockCount,
  preBookCount,
}: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) {
    return (
      <section className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-900 px-6 py-12 text-white shadow-sm sm:px-10 sm:py-16 lg:px-14 dark:border-zinc-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-zinc-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Direct China-to-Bangladesh Imports
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Authentic tech, transparent pricing &amp; tracked pre-books.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300 sm:text-base">
              Shop sealed smartphones, Soundcore &amp; JBL audio, smart watches, and
              Anker / Ugreen GaN charging combos — ready to ship from Dhaka or
              pre-booked directly from our China sourcing batches.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/products"
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100"
              >
                Shop Catalog
              </Link>
              <Link
                href="/products?availability=PRE_BOOK"
                className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Explore Pre-Book
              </Link>
              <Link
                href="/products?deals=true"
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-amber-300 transition hover:text-amber-200"
              >
                View Ongoing Offers &rarr;
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4 lg:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                Ready in Dhaka
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {inStockCount}
              </p>
              <p className="mt-0.5 text-xs text-zinc-300">
                In-stock items ready for dispatch
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Incoming Air Cargo
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {preBookCount}
              </p>
              <p className="mt-0.5 text-xs text-zinc-300">
                Open for pre-book (10–18 days ETA)
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const current = banners[activeIndex] ?? banners[0];
  const ctaHref = safeExternalHref(current.ctaLink);
  const imageBroken = failedImages[current.id];

  return (
    <section
      aria-label="Featured campaigns"
      className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-900 text-white shadow-sm dark:border-zinc-800"
    >
      <div className="relative min-h-[20rem] sm:min-h-[24rem]">
        {banners.map((banner, idx) => {
          const isActive = idx === activeIndex;
          const broken = failedImages[banner.id];
          if (broken) return null;
          return (
            <img
              key={banner.id}
              src={banner.imageUrl}
              alt={banner.title}
              fetchPriority={idx === 0 ? "high" : "low"}
              loading={idx === 0 ? undefined : "lazy"}
              decoding="async"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [banner.id]: true }))
              }
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                isActive ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            />
          );
        })}

        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            imageBroken
              ? "bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900"
              : "bg-gradient-to-r from-zinc-950/90 via-zinc-950/65 to-zinc-950/20"
          }`}
        />

        <div className="relative z-10 flex min-h-[20rem] max-w-2xl flex-col justify-center px-6 py-12 sm:min-h-[24rem] sm:px-10 lg:px-14">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-zinc-100 backdrop-blur-xs">
            Featured Campaign
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {current.title}
          </h1>
          {current.subtitle && (
            <p className="mt-3 text-sm leading-relaxed text-zinc-200 sm:text-base">
              {current.subtitle}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={ctaHref}
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100"
            >
              {current.ctaText || "Explore Offer"}
            </Link>
            <Link
              href="/products"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              Browse All
            </Link>
          </div>
        </div>

        {banners.length > 1 && (
          <>
            <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2 sm:bottom-6 sm:right-6">
              <button
                type="button"
                aria-label="Previous campaign"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + banners.length) % banners.length)
                }
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-xs transition hover:bg-black/65"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Next campaign"
                onClick={() => setActiveIndex((prev) => (prev + 1) % banners.length)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-xs transition hover:bg-black/65"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className="absolute bottom-5 left-6 z-10 flex items-center gap-2 sm:bottom-7 sm:left-10 lg:left-14">
              {banners.map((banner, idx) => (
                <button
                  key={banner.id}
                  type="button"
                  aria-label={`View campaign ${idx + 1}: ${banner.title}`}
                  aria-current={idx === activeIndex ? "true" : undefined}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeIndex ? "w-6 bg-white" : "w-2 bg-white/45 hover:bg-white/75"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
