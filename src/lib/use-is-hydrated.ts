"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Per-component hydration flag safe with Next.js 16.5 Partial Prerendering
 * and streaming <Suspense> boundaries. Unlike a parent context boolean, this
 * always evaluates to `false` during a newly streamed boundary's own hydration
 * pass, then flips cleanly to `true` — preventing React error #418 when
 * syncing localStorage-backed state inside streamed content.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
