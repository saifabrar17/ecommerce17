import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.AUTH_URL ||
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
    template: "%s | Buynify",
  },
  description:
    "Shop authentic smartphones, audio gear, smart watches, and GaN chargers sourced directly from China to Bangladesh with transparent pre-book ETAs and warranty support.",
  openGraph: {
    type: "website",
    locale: "en_BD",
    siteName: "Buynify",
    title: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
    description:
      "Authentic smartphones, audio gear, smart watches, and GaN chargers sourced directly from China to Bangladesh with transparent pre-book ETAs and warranty support.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buynify — China-to-Bangladesh Tech & Pre-Book Store",
    description:
      "Authentic smartphones, audio gear, smart watches, and GaN chargers sourced directly from China to Bangladesh.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 font-sans">
        {children}
      </body>
    </html>
  );
}
