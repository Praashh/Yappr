import "~/styles/globals.css";

import { type Metadata, type Viewport } from "next";
import { Anybody, Figtree } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";

import { env } from "~/env";
import { PostHogIdentify } from "~/components/analytics/PostHogIdentify";
import { TRPCReactProvider } from "~/trpc/react";

const siteTitle = "Yappr — AI Speaking Coach";
const siteDescription =
  "Pick a real-life situation, have the conversation out loud, and get instant fluency, grammar, clarity, and filler-word feedback with improved phrasing.";

export const viewport: Viewport = {
  themeColor: "#FFB0CE",
};

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
  title: {
    default: siteTitle,
    template: "%s | Yappr",
  },
  description: siteDescription,
  applicationName: "Yappr",
  keywords: [
    "AI speaking coach",
    "speaking practice",
    "fluency feedback",
    "conversation practice",
    "filler words",
    "pronunciation practice",
    "job interview practice",
    "language speaking coach",
    "Yappr",
  ],
  authors: [{ name: "Yappr" }],
  creator: "Yappr",
  publisher: "Yappr",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Yappr",
    title: siteTitle,
    description: siteDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-figtree",
});

const anybody = Anybody({
  subsets: ["latin"],
  weight: "variable",
  axes: ["wdth"],
  variable: "--font-anybody",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider>
      <html lang="en" className={`${figtree.variable} ${anybody.variable}`}>
        <body className="min-h-screen bg-[#FFB0CE] font-sans text-[#3B0A1E] antialiased">
          <PostHogIdentify />
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
