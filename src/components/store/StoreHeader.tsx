import { Suspense } from "react";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { getActiveCategories } from "@/lib/store-queries";
import { StoreHeaderClient } from "@/components/store/StoreHeaderClient";

async function AccountControls() {
  const session = await auth();

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 sm:text-sm"
      >
        <span>Sign in</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {session.user.role === "ADMIN" && (
        <Link
          href="/admin"
          className="inline-flex items-center rounded-lg border border-zinc-900 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 sm:px-3"
        >
          Admin
        </Link>
      )}
      <Link
        href="/account"
        className="hidden items-center rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900 sm:inline-flex sm:px-3"
      >
        Orders
      </Link>
      <span className="hidden max-w-[8rem] truncate text-xs font-medium text-zinc-600 xl:inline">
        {session.user.name || session.user.email}
      </span>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button
          type="submit"
          className="shrink-0 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900 sm:px-3"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}

async function StoreHeaderData() {
  const categories = await getActiveCategories();
  return (
    <StoreHeaderClient
      categories={categories}
      accountSlot={
        <Suspense
          fallback={
            <span className="inline-flex h-9 w-16 items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400">
              &hellip;
            </span>
          }
        >
          <AccountControls />
        </Suspense>
      }
    />
  );
}

export function StoreHeader() {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
          <div className="h-7 bg-zinc-900" />
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
            <span className="text-lg font-bold tracking-tight text-zinc-900">
              Buynify
            </span>
          </div>
        </header>
      }
    >
      <StoreHeaderData />
    </Suspense>
  );
}
