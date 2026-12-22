import type { Metadata } from "next";
import { CartClient } from "@/components/store/CartClient";

export const metadata: Metadata = {
  title: "Shopping Cart",
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <CartClient />
    </div>
  );
}
