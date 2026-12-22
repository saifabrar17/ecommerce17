import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ProfileForm } from "@/components/account/ProfileForm";

export const metadata: Metadata = {
  title: "Profile & Password",
};

async function ProfileContent() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/account/profile");
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      phone: true,
    },
  });

  if (!user) {
    redirect("/login?callbackUrl=/account/profile");
  }

  return (
    <ProfileForm
      initialName={user.name ?? ""}
      email={user.email}
      initialPhone={user.phone ?? ""}
    />
  );
}

export default function AccountProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70" />
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
