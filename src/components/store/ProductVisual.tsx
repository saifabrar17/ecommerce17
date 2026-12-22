"use client";

import { useState } from "react";
import Image from "next/image";
import { isCloudinaryUrl, optimizeCloudinaryUrl } from "@/lib/store-utils";

interface ProductVisualProps {
  src: string | null | undefined;
  alt: string;
  categorySlug?: string;
  brandName?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  compact?: boolean;
}

function getCategoryAccent(categorySlug?: string): {
  bg: string;
  ink: string;
  label: string;
} {
  switch (categorySlug) {
    case "mobile-phones":
      return {
        bg: "from-slate-100 via-zinc-50 to-sky-50",
        ink: "text-slate-400",
        label: "Smartphone",
      };
    case "speakers":
      return {
        bg: "from-zinc-100 via-neutral-50 to-orange-50",
        ink: "text-orange-400",
        label: "Audio Speaker",
      };
    case "tws":
      return {
        bg: "from-zinc-100 via-slate-50 to-indigo-50",
        ink: "text-indigo-400",
        label: "TWS Earbuds",
      };
    case "smart-watches":
      return {
        bg: "from-zinc-100 via-slate-50 to-emerald-50",
        ink: "text-emerald-500",
        label: "Smart Watch",
      };
    case "charger-cable-combos":
    case "power-bank":
      return {
        bg: "from-zinc-100 via-amber-50/40 to-zinc-50",
        ink: "text-amber-500",
        label: "Power & Charging",
      };
    default:
      return {
        bg: "from-zinc-100 via-zinc-50 to-stone-100",
        ink: "text-zinc-400",
        label: "Authentic Tech",
      };
  }
}

export function CategoryIcon({
  slug,
  className = "h-10 w-10",
}: {
  slug?: string;
  className?: string;
}) {
  switch (slug) {
    case "mobile-phones":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M10.5 18.5h3" strokeLinecap="round" />
        </svg>
      );
    case "speakers":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <rect x="5" y="3" width="14" height="18" rx="2.5" />
          <circle cx="12" cy="14" r="4" />
          <circle cx="12" cy="7" r="1.2" />
        </svg>
      );
    case "tws":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <path d="M7.5 11.5v5.5a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V10A3.5 3.5 0 0 0 8 6.5h0A3.5 3.5 0 0 0 4.5 10v0a2 2 0 0 0 2 2h1" />
          <path d="M16.5 11.5v5.5a2 2 0 0 1-2 2h0a2 2 0 0 1-2-2V10A3.5 3.5 0 0 1 16 6.5h0A3.5 3.5 0 0 1 19.5 10v0a2 2 0 0 1-2 2h-1" />
        </svg>
      );
    case "smart-watches":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <rect x="6.5" y="6" width="11" height="12" rx="3" />
          <path d="M9 6V3.5A1.5 1.5 0 0 1 10.5 2h3A1.5 1.5 0 0 1 15 3.5V6" />
          <path d="M9 18v2.5A1.5 1.5 0 0 0 10.5 22h3a1.5 1.5 0 0 0 1.5-1.5V18" />
          <path d="M12 9.5v2.8l1.8 1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "charger-cable-combos":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <path d="M13 2 5 13h6l-1 9 8-11h-6l1-9Z" strokeLinejoin="round" />
        </svg>
      );
    case "power-bank":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <rect x="5" y="3" width="14" height="18" rx="2.5" />
          <path d="M12.5 8 9.5 13h3l-1 4 3-5h-3l1-4Z" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="9.5" cy="9.5" r="1.5" />
          <path d="m20 15-4.5-4.5L7 19" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function ProductVisual({
  src,
  alt,
  categorySlug,
  brandName,
  className = "",
  imgClassName = "h-full w-full object-contain p-3",
  priority = false,
  compact = false,
}: ProductVisualProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const accent = getCategoryAccent(categorySlug);
  const showImage = Boolean(src) && failedSrc !== src;

  if (showImage && src) {
    const optimizedSrc = optimizeCloudinaryUrl(src);
    const useNextImage = isCloudinaryUrl(optimizedSrc);

    return (
      <div className={`relative overflow-hidden bg-white ${className}`}>
        {useNextImage ? (
          <Image
            src={optimizedSrc}
            alt={alt}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={priority}
            onError={() => setFailedSrc(src)}
            className={imgClassName}
          />
        ) : (
          <img
            src={optimizedSrc}
            alt={alt}
            loading={priority ? undefined : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            onError={() => setFailedSrc(src)}
            className={imgClassName}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${accent.bg} ${className}`}
      role="img"
      aria-label={alt}
    >
      <CategoryIcon
        slug={categorySlug}
        className={`${accent.ink} ${compact ? "h-6 w-6" : "h-12 w-12"}`}
      />
      {!compact && (
        <div className="mt-2.5 px-3 text-center">
          {brandName && (
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              {brandName}
            </p>
          )}
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            {accent.label}
          </p>
        </div>
      )}
    </div>
  );
}
