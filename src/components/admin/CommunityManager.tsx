"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/admin/ToastProvider";

interface QuestionItem {
  id: string;
  question: string;
  answer: string | null;
  isPublished: boolean;
  createdAt: string;
  product: { id: string; name: string; slug: string };
  user: { name: string | null; email: string };
}

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
  product: { id: string; name: string; slug: string };
  user: { name: string | null; email: string };
  order: { orderNumber: string; status: string };
}

interface DemandItem {
  productId: string;
  productName: string;
  productSlug: string;
  fulfillmentMode: string;
  requestCount: number;
  contacts: string[];
}

export function CommunityManager() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<"qa" | "reviews" | "demand">("qa");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [demand, setDemand] = useState<DemandItem[]>([]);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/community");
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to load community data", "error");
        return;
      }
      setQuestions(data.questions ?? []);
      setReviews(data.reviews ?? []);
      setDemand(data.restockDemand ?? []);
      const drafts: Record<string, string> = {};
      for (const q of data.questions ?? []) {
        drafts[q.id] = q.answer ?? "";
      }
      setAnswerDrafts(drafts);
    } catch {
      showToast("Network error loading community data", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  async function handlePublishAnswer(id: string) {
    const answer = (answerDrafts[id] ?? "").trim();
    if (answer.length < 2) {
      showToast("Type an answer before publishing.", "error");
      return;
    }
    try {
      const res = await fetch(`/api/admin/community/questions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer, isPublished: true }),
      });
      if (!res.ok) {
        showToast("Failed to publish answer", "error");
        return;
      }
      showToast("Answer published to PDP!", "success");
      await fetchAll();
    } catch {
      showToast("Network error publishing answer", "error");
    }
  }

  async function handleToggleReview(id: string, isApproved: boolean) {
    try {
      const res = await fetch(`/api/admin/community/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isApproved }),
      });
      if (!res.ok) {
        showToast("Failed to update review visibility", "error");
        return;
      }
      showToast(isApproved ? "Review visible" : "Review hidden", "info");
      await fetchAll();
    } catch {
      showToast("Network error updating review", "error");
    }
  }

  const unansweredCount = questions.filter((q) => !q.isPublished).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Community &amp; Restock Demand
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Answer customer Q&amp;A, moderate verified reviews, and prioritize
          China imports from Notify Me requests.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("qa")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === "qa"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
          }`}
        >
          Q&amp;A Inbox ({unansweredCount} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab("reviews")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === "reviews"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
          }`}
        >
          Verified Reviews ({reviews.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("demand")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
            tab === "demand"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
          }`}
        >
          Restock Demand ({demand.length})
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-zinc-500">Loading...</p>
      ) : tab === "qa" ? (
        <div className="space-y-3">
          {questions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
              No customer questions yet.
            </p>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/products/${q.product.slug}`}
                    className="text-xs font-semibold text-zinc-900 underline underline-offset-4"
                  >
                    {q.product.name}
                  </Link>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      q.isPublished
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {q.isPublished ? "Published" : "Unanswered"}
                  </span>
                </div>
                <p className="text-sm font-medium text-zinc-900">
                  Q: {q.question}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Asked by {q.user.name || q.user.email}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={answerDrafts[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type public answer..."
                    className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => handlePublishAnswer(q.id)}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    {q.isPublished ? "Update Answer" : "Publish Answer"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === "reviews" ? (
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
              No verified reviews yet.
            </p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Link
                      href={`/products/${r.product.slug}`}
                      className="font-semibold text-zinc-900 underline underline-offset-4"
                    >
                      {r.product.name}
                    </Link>
                    <span className="font-bold text-amber-500">
                      {"★".repeat(r.rating)}
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Order {r.order.orderNumber}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-800">{r.comment}</p>
                  <p className="text-[11px] text-zinc-500">
                    By {r.user.name || r.user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleReview(r.id, !r.isApproved)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    r.isApproved
                      ? "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {r.isApproved ? "Hide Review" : "Approve / Show"}
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[36rem] border-collapse text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Requests</th>
                <th className="px-4 py-3">Sample Contacts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {demand.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                    No Notify Me requests yet.
                  </td>
                </tr>
              ) : (
                demand.map((d) => (
                  <tr key={d.productId}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/products/${d.productSlug}`}
                        className="font-semibold text-zinc-900 underline underline-offset-4"
                      >
                        {d.productName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{d.fulfillmentMode}</td>
                    <td className="px-4 py-3 font-mono font-bold text-zinc-900">
                      {d.requestCount}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">
                      {d.contacts.join(", ")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
