import { Suspense } from "react";
import Link from "next/link";
import { auth, signOut } from "@/lib/auth";

async function AuthStatusBar() {
  const session = await auth();

  if (!session?.user) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/login"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Sign in
        </Link>
        <Link
          href="/signup"
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
        >
          Create account
        </Link>
        <Link
          href="/admin"
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
        >
          Admin (Protected)
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700">
        Signed in as <strong>{session.user.email}</strong> ({session.user.role})
      </span>
      {session.user.role === "ADMIN" && (
        <Link
          href="/admin"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Open Admin Dashboard
        </Link>
      )}
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-zinc-900">
      <main className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
          Milestone 1: Foundation
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Buynify</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          China-to-Bangladesh e-commerce and pre-book platform. Next.js App Router,
          PostgreSQL + Prisma, Auth.js, and Cloudinary media abstraction are configured.
        </p>

        <div className="mt-6 border-t border-zinc-100 pt-6">
          <Suspense fallback={<div className="text-sm text-zinc-500">Checking session...</div>}>
            <AuthStatusBar />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
