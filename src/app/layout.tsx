import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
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

const THEME_INIT_SCRIPT = `(function(){try{var k='buynify:theme';var t=localStorage.getItem(k);var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;if(d){r.classList.add('dark');r.style.colorScheme='dark';}else{r.classList.remove('dark');r.style.colorScheme='light';}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 font-sans dark:bg-zinc-950 dark:text-zinc-100">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
