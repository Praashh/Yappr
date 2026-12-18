import { type Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Start practicing real-life conversations with Yappr. Choose a 7-day pass or top up your speaking minutes anytime.",
  alternates: {
    canonical: "/pricing",
  },
  openGraph: {
    title: "Pricing | Yappr",
    description:
      "Start practicing real-life conversations with Yappr. Choose a 7-day pass or top up your speaking minutes anytime.",
    url: "/pricing",
  },
};

export default function PricingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
