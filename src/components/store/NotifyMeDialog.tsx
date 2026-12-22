"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useToast } from "@/components/admin/ToastProvider";

interface NotifyMeDialogProps {
  open: boolean;
  productId: string;
  productName: string;
  variantId: string | null;
  variantLabel: string | null;
  onClose: () => void;
}

export function NotifyMeDialog({
  open,
  productId,
  productName,
  variantId,
  variantLabel,
  onClose,
}: NotifyMeDialogProps) {
  const { showToast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setErrorMsg(null);
      setSubmitted(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/community/stock-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          variantId,
          phoneOrEmail: contact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to save restock alert.");
        return;
      }
      setSubmitted(true);
      setContact("");
      showToast("Restock alert saved! We will notify you when back.", "success");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        ) {
          onClose();
        }
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <h2 id={titleId} className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        Notify Me When Back
      </h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        Leave your phone number or email for <strong>{productName}</strong>
        {variantLabel ? ` (${variantLabel})` : ""}. We&apos;ll notify you as
        soon as it restocks from China.
      </p>

      {submitted ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            You&apos;re on the list! We&apos;ll reach out when this item is
            available again.
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-400">
              {errorMsg}
            </p>
          )}
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">Phone or Email</span>
            <input
              type="text"
              required
              autoFocus
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="01XXXXXXXXX or you@example.com"
              className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-400"
            />
          </label>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {submitting ? "Saving..." : "Notify Me"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
