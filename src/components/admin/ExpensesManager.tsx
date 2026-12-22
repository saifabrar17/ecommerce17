"use client";

import { useCallback, useEffect, useState } from "react";
import type { ExpenseCategory } from "@prisma/client";
import { formatBdt } from "@/lib/admin-utils";
import { EXPENSE_CATEGORY_LABELS } from "@/lib/order-utils";
import { useToast } from "@/components/admin/ToastProvider";

interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amountBdt: number;
  expenseDate: string;
  note: string | null;
}

export function ExpensesManager() {
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("ADS_MARKETING");
  const [amountBdt, setAmountBdt] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/expenses");
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to load expenses", "error");
        return;
      }
      setExpenses(data.expenses ?? []);
    } catch {
      showToast("Network error loading expenses", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchExpenses();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchExpenses]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          amountBdt: Number(amountBdt),
          expenseDate,
          note: note.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Failed to add expense", "error");
        return;
      }
      showToast("Expense logged!", "success");
      setTitle("");
      setAmountBdt("");
      setNote("");
      await fetchExpenses();
    } catch {
      showToast("Network error adding expense", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast("Failed to delete expense", "error");
        return;
      }
      showToast("Expense removed", "info");
      await fetchExpenses();
    } catch {
      showToast("Network error deleting expense", "error");
    }
  }

  const totalAmount = expenses.reduce((s, e) => s + e.amountBdt, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Business Expenses
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Log Facebook Ads, packaging, rent, and shipping losses for accurate
            Profit &amp; Loss reporting.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-right dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Total Logged
          </p>
          <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {formatBdt(totalAmount)}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid min-w-0 gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-12 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Expense title (e.g., Facebook Boost Dec)"
          className="w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-2 text-xs sm:col-span-4 dark:border-zinc-700"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          className="w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs sm:col-span-3 dark:border-zinc-700 dark:bg-zinc-900"
        >
          {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map(
            (cat) => (
              <option key={cat} value={cat}>
                {EXPENSE_CATEGORY_LABELS[cat]}
              </option>
            )
          )}
        </select>
        <input
          type="number"
          required
          min={1}
          value={amountBdt}
          onChange={(e) => setAmountBdt(e.target.value)}
          placeholder="Amount BDT"
          className="w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs sm:col-span-2 dark:border-zinc-700"
        />
        <input
          type="date"
          required
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
          className="w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-2 text-xs sm:col-span-3 dark:border-zinc-700"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional note..."
          className="w-full min-w-0 rounded-lg border border-zinc-300 px-3 py-2 text-xs sm:col-span-9 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 sm:col-span-3 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {submitting ? "Saving..." : "+ Log Expense"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[40rem] border-collapse text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                  Loading expenses...
                </td>
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-500 dark:text-zinc-400">
                  No expenses logged yet.
                </td>
              </tr>
            ) : (
              expenses.map((exp) => (
                <tr key={exp.id}>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                    {new Date(exp.expenseDate).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{exp.title}</p>
                    {exp.note && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{exp.note}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                      {EXPENSE_CATEGORY_LABELS[exp.category]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                    {formatBdt(exp.amountBdt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(exp.id)}
                      className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/60"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
