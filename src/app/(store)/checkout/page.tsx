import { Suspense } from "react";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { CheckoutClient } from "@/components/store/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
};

async function CheckoutWithSession() {
  const session = await auth();

  if (!session?.user?.id) {
    return <CheckoutClient />;
  }

  const [user, savedAddresses] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, phone: true },
    }),
    db.customerAddress.findMany({
      where: { userId: session.user.id },
      orderBy: [
        { isDefaultShipping: "desc" },
        { isDefaultBilling: "desc" },
        { updatedAt: "desc" },
      ],
      select: {
        id: true,
        label: true,
        recipientName: true,
        phone: true,
        division: true,
        district: true,
        address: true,
        isDefaultShipping: true,
        isDefaultBilling: true,
      },
    }),
  ]);

  return (
    <CheckoutClient
      initialName={user?.name ?? session.user.name ?? undefined}
      initialPhone={user?.phone ?? undefined}
      savedAddresses={savedAddresses}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />}>
        <CheckoutWithSession />
      </Suspense>
    </div>
  );
}
