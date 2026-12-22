"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/ToastProvider";

interface EligibleOrderOption {
  orderId: string;
  orderNumber: string;
}

export function ReviewFormClient({
  productId,
  productSlug,
  isAuthenticated,
  eligibleOrders,
}: {
  productId: string;
  productSlug: string;
  isAuthenticated: boolean;
  eligibleOrders: EligibleOrderOption[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [orderId, setOrderId] = useState(eligibleOrders[0]?.orderId ?? "");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isAuthenticated) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/products/${productSlug}#reviews`)}`}
        className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        Sign in to Review
      </Link>
    );
  }

  if (eligibleOrders.length === 0) {
    return (
      <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
        Reviews unlock after delivery
      </span>
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/community/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, orderId, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit review.");
        return;
      }
      showToast("Thank you! Your verified review is published.", "success");
      setComment("");
      setOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Network error submitting review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full sm:w-auto">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Write Verified Review
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-3 w-full space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:min-w-[26rem] dark:border-zinc-800 dark:bg-zinc-900"
        >
          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-400">
              {errorMsg}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">Delivered Order</span>
              <select
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 font-mono text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-400"
              >
                {eligibleOrders.map((o) => (
                  <option key={o.orderId} value={o.orderId}>
                    {o.orderNumber}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">Rating</span>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-400"
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Good</option>
                <option value={3}>3 Stars — Average</option>
                <option value={2}>2 Stars — Poor</option>
                <option value={1}>1 Star — Very Poor</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Your Review</span>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share build quality, delivery experience, authenticity..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-400"
            />
          </label>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {submitting ? "Submitting..." : "Publish Review"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function QuestionFormClient({
  productId,
  productSlug,
  isAuthenticated,
}: {
  productId: string;
  productSlug: string;
  isAuthenticated: boolean;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!isAuthenticated) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/products/${productSlug}#qa`)}`}
        className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        Sign in to Ask
      </Link>
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/community/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, question }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit your question.");
        return;
      }
      setQuestion("");
      setSubmitted(true);
      setOpen(false);
      showToast("Question submitted! It will appear once answered.", "success");
    } catch {
      setErrorMsg("Network error submitting question.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full sm:w-auto">
      {submitted && (
        <span className="mr-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          Question sent for reply!
        </span>
      )}
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setOpen(true);
          }}
          className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Ask a Question
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-3 w-full space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:min-w-[26rem] dark:border-zinc-800 dark:bg-zinc-900"
        >
          {errorMsg && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/50 dark:text-red-400">
              {errorMsg}
            </p>
          )}
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Your Question</span>
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about warranty, charger plug, region, or ETA..."
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-400"
            />
          </label>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {submitting ? "Sending..." : "Submit Question"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
