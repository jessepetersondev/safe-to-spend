import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata } from "next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Safe-to-Spend",
    template: "%s | Safe-to-Spend",
  },
  description:
    "Daily budgeting app that answers one question: How much money can I safely spend today? Track your spending with automatic bank sync and smart rollover rules.",
  keywords: [
    "budgeting",
    "personal finance",
    "daily allocation",
    "bank sync",
    "spending tracker",
    "savings",
    "money management",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Safe-to-Spend",
    title: "Safe-to-Spend - Daily Budget Tracker",
    description:
      "Know exactly how much you can safely spend today with automatic bank sync and smart daily allocation",
  },
  twitter: {
    card: "summary_large_image",
    title: "Safe-to-Spend - Daily Budget Tracker",
    description:
      "Know exactly how much you can safely spend today with automatic bank sync and smart daily allocation",
  },
  robots: {
    index: true,
    follow: true,
  },
};

// JSON-LD structured data for SEO
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Safe-to-Spend",
  description:
    "Daily budgeting app that helps you track spending and know exactly how much money you can safely spend today",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SiteHeader />
          <main id="main-content">{children}</main>
          <SiteFooter />
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
