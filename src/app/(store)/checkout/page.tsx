import { Suspense } from "react";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { CheckoutClient } from "@/components/store/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
};

async function CheckoutWithSession() {
  const session = await auth();
  return <CheckoutClient initialName={session?.user?.name ?? undefined} />;
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-zinc-200/70" />}>
        <CheckoutWithSession />
      </Suspense>
    </div>
  );
}
