"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

export type AdminModalSize = "md" | "lg" | "xl";

interface AdminModalProps {
  open: boolean;
  title: string;
  description?: string;
  size?: AdminModalSize;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}

const SIZE_CLASSES: Record<AdminModalSize, string> = {
  md: "w-[min(94vw,34rem)]",
  lg: "w-[min(94vw,48rem)]",
  xl: "w-[min(96vw,68rem)]",
};

function isPointerOutsideDialog(e: PointerEvent | MouseEvent, dialog: HTMLDialogElement) {
  const rect = dialog.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
}

export function AdminModal({
  open,
  title,
  description,
  size = "md",
  busy = false,
  onClose,
  children,
}: AdminModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native <dialog closedby> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || busy) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    function handlePointerDown(e: PointerEvent) {
      if (!dialog) return;
      pressedOutsideRef.current = isPointerOutsideDialog(e, dialog);
    }

    function handlePointerUp(e: PointerEvent) {
      if (!dialog || !pressedOutsideRef.current) return;
      pressedOutsideRef.current = false;
      if (isPointerOutsideDialog(e, dialog)) {
        onClose();
      }
    }

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [busy, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      closedby={busy ? "none" : "any"}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClose={() => {
        if (open && !busy) onClose();
      }}
      className={`m-auto ${SIZE_CLASSES[size]} max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl open:flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100`}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="min-w-0">
          <h1 id={titleId} className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {title}
          </h1>
          {description && (
            <p id={descId} className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg leading-none text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          &times;
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {open ? children : null}
      </div>
    </dialog>
  );
}
