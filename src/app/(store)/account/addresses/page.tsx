import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AddressesManager } from "@/components/account/AddressesManager";

export const metadata: Metadata = {
  title: "Saved Addresses",
};

async function AddressesContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/addresses");
  }

  const [addresses, user] = await Promise.all([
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
    db.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, phone: true },
    }),
  ]);

  return (
    <AddressesManager
      initialAddresses={addresses}
      defaultName={user?.name ?? undefined}
      defaultPhone={user?.phone ?? undefined}
    />
  );
}

export default function AccountAddressesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <AddressesContent />
    </Suspense>
  );
}
