import { Suspense } from "react";
import { ToastProvider } from "@/components/admin/ToastProvider";
import { CompareProvider } from "@/components/store/CompareProvider";
import { CartProvider } from "@/components/store/CartProvider";
import { CompareTray } from "@/components/store/CompareTray";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <CartProvider>
        <CompareProvider>
          <div className="flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <StoreHeader />
            <main className="flex-1">{children}</main>
            <StoreFooter />
            <Suspense fallback={null}>
              <CompareTray />
            </Suspense>
          </div>
        </CompareProvider>
      </CartProvider>
    </ToastProvider>
  );
}
