import Link from "next/link";

interface ComingSoonPageProps {
  title: string;
  description: string;
  milestone?: string;
}

export function ComingSoonPage({
  title,
  description,
  milestone = "Milestone 4",
}: ComingSoonPageProps) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
        Scheduled for {milestone}
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/admin/products"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Manage Products
        </Link>
        <Link
          href="/admin/purchases"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Manage Purchases
        </Link>
      </div>
    </div>
  );
}
