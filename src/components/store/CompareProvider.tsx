"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CompareItemSummary } from "@/lib/store-types";
import { useToast } from "@/components/admin/ToastProvider";

const STORAGE_KEY = "buynify:compare:v1";
const COMPARE_EVENT = "buynify:compare-change";
export const MAX_COMPARE_DESKTOP = 4;

const EMPTY_RAW = "[]";

function subscribeToCompareStore(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(COMPARE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(COMPARE_EVENT, callback);
  };
}

function getCompareSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_RAW;
  } catch {
    return EMPTY_RAW;
  }
}

function getServerCompareSnapshot(): string {
  return EMPTY_RAW;
}

function writeStoredItems(nextItems: CompareItemSummary[]) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(nextItems.slice(0, MAX_COMPARE_DESKTOP))
    );
    window.dispatchEvent(new Event(COMPARE_EVENT));
  } catch {
    // Ignore quota / private browsing errors
  }
}

function subscribeHydrated() {
  return () => {};
}

interface CompareContextValue {
  items: CompareItemSummary[];
  hydrated: boolean;
  isInCompare: (productId: string) => boolean;
  toggleItem: (item: CompareItemSummary) => void;
  addItem: (item: CompareItemSummary) => void;
  removeItem: (productId: string) => void;
  clearAll: () => void;
  replaceAll: (nextItems: CompareItemSummary[]) => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

function parseStoredItems(raw: string): CompareItemSummary[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is CompareItemSummary =>
          Boolean(x) &&
          typeof x.id === "string" &&
          typeof x.slug === "string" &&
          typeof x.categoryId === "string"
      )
      .slice(0, MAX_COMPARE_DESKTOP);
  } catch {
    return [];
  }
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const rawItems = useSyncExternalStore(
    subscribeToCompareStore,
    getCompareSnapshot,
    getServerCompareSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false
  );
  const items = useMemo(() => parseStoredItems(rawItems), [rawItems]);
  const [pendingReplace, setPendingReplace] =
    useState<CompareItemSummary | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pendingReplace && !dialog.open) {
      dialog.showModal();
    } else if (!pendingReplace && dialog.open) {
      dialog.close();
    }
  }, [pendingReplace]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const handleClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isInside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isInside) {
          dialog.close();
        }
      };
      dialog.addEventListener("click", handleClick);
      return () => dialog.removeEventListener("click", handleClick);
    }
  }, []);

  const isInCompare = useCallback(
    (productId: string) => items.some((item) => item.id === productId),
    [items]
  );

  const addItem = useCallback(
    (item: CompareItemSummary) => {
      if (items.some((existing) => existing.id === item.id)) {
        return;
      }

      if (items.length > 0 && items[0].categoryId !== item.categoryId) {
        setPendingReplace(item);
        return;
      }

      const isNarrow =
        typeof window !== "undefined" && window.innerWidth < 768;
      if (items.length >= MAX_COMPARE_DESKTOP) {
        showToast(
          `You can compare up to ${MAX_COMPARE_DESKTOP} products at once.`,
          "info"
        );
        return;
      }

      writeStoredItems([...items, item]);
      if (isNarrow && items.length >= 2) {
        showToast(
          "Added to compare. Best viewed side-by-side (2 at a time) on mobile.",
          "info"
        );
      } else {
        showToast(`Added ${item.name} to compare`, "success");
      }
    },
    [items, showToast]
  );

  const removeItem = useCallback(
    (productId: string) => {
      writeStoredItems(items.filter((item) => item.id !== productId));
    },
    [items]
  );

  const toggleItem = useCallback(
    (item: CompareItemSummary) => {
      if (items.some((existing) => existing.id === item.id)) {
        removeItem(item.id);
        showToast(`Removed ${item.name} from compare`, "info");
      } else {
        addItem(item);
      }
    },
    [items, addItem, removeItem, showToast]
  );

  const clearAll = useCallback(() => {
    writeStoredItems([]);
  }, []);

  const replaceAll = useCallback((nextItems: CompareItemSummary[]) => {
    writeStoredItems(nextItems);
  }, []);

  const value = useMemo<CompareContextValue>(
    () => ({
      items,
      hydrated,
      isInCompare,
      toggleItem,
      addItem,
      removeItem,
      clearAll,
      replaceAll,
    }),
    [items, hydrated, isInCompare, toggleItem, addItem, removeItem, clearAll, replaceAll]
  );

  const currentCategoryName = items[0]?.categoryName ?? "current category";

  return (
    <CompareContext.Provider value={value}>
      {children}

      <dialog
        ref={dialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClose={() => setPendingReplace(null)}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-2xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-zinc-900">
          Compare products in the same category
        </h2>
        <p id={descId} className="mt-2 text-sm leading-relaxed text-zinc-600">
          Your compare tray currently holds{" "}
          <strong className="text-zinc-900">{items.length}</strong>{" "}
          {items.length === 1 ? "item" : "items"} from{" "}
          <strong className="text-zinc-900">{currentCategoryName}</strong>.
          To keep specification rows aligned, replace your list to compare{" "}
          <strong className="text-zinc-900">{pendingReplace?.categoryName}</strong>?
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={() => setPendingReplace(null)}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Keep {currentCategoryName}
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingReplace) {
                writeStoredItems([pendingReplace]);
                showToast(
                  `Started new compare list in ${pendingReplace.categoryName}`,
                  "success"
                );
              }
              setPendingReplace(null);
            }}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Replace with {pendingReplace?.categoryName ?? "new item"}
          </button>
        </div>
      </dialog>
    </CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error("useCompare must be used within a CompareProvider");
  }
  return ctx;
}
