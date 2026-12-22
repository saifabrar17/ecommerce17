"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart, type CartItem } from "@/components/store/CartProvider";
import { useToast } from "@/components/admin/ToastProvider";

interface ReorderButtonProps {
  items: Array<Omit<CartItem, "quantity"> & { quantity: number; available: boolean }>;
  className?: string;
  label?: string;
}

export function ReorderButton({
  items,
  className = "",
  label = "Reorder",
}: ReorderButtonProps) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  function handleReorder() {
    setBusy(true);
    try {
      const available = items.filter((item) => item.available);
      if (available.length === 0) {
        showToast("None of the items in this order are currently available.", "error");
        return;
      }

      for (const item of available) {
        const { quantity, available: _avail, ...cartItem } = item;
        void _avail;
        addItem(cartItem, quantity);
      }

      if (available.length < items.length) {
        showToast(
          `Added ${available.length} of ${items.length} available items to your cart.`,
          "info"
        );
      }
      router.push("/cart");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleReorder}
      className={
        className ||
        "inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
      }
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{busy ? "Adding..." : label}</span>
    </button>
  );
}
