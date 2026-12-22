import { Suspense } from "react";
import type { Metadata } from "next";
import { TrackOrderClient } from "@/components/store/TrackOrderClient";

export const metadata: Metadata = {
  title: "Track Your Order",
};

async function TrackContent({
  searchParams,
}: {
  searchParams: Promise<{ orderNumber?: string; phone?: string }>;
}) {
  const sp = await searchParams;
  return (
    <TrackOrderClient
      initialOrderNumber={sp.orderNumber}
      initialPhone={sp.phone}
    />
  );
}

export default function TrackPage(props: PageProps<"/track">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="mx-auto h-64 max-w-3xl animate-pulse rounded-2xl bg-zinc-200/70" />}>
        <TrackContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
