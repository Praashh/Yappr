"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

function CheckoutStatusContent() {
  const searchParams = useSearchParams();
  const status = searchParams.get("status");

  const config = getStatusConfig(status);

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-950 px-4">
      <div className="w-full max-w-md text-center">
        <div className="mb-6 text-6xl">{config.icon}</div>
        <h1 className="mb-3 text-2xl font-bold text-stone-100">
          {config.title}
        </h1>
        <p className="mb-8 text-stone-400">{config.description}</p>
        <Link
          href={config.linkHref}
          className="inline-block rounded-lg bg-orange-500 px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-600"
        >
          {config.linkLabel}
        </Link>
      </div>
    </div>
  );
}

function getStatusConfig(status: string | null) {
  switch (status) {
    case "succeeded":
      return {
        icon: "\u2705",
        title: "Payment Successful!",
        description:
          "Your payment has been processed. You're all set to start practicing.",
        linkHref: "/dashboard",
        linkLabel: "Start Practicing",
      };
    case "pending":
    case "processing":
      return {
        icon: "\u23F3",
        title: "Payment Pending",
        description:
          "Your payment is being processed. This may take a moment. You can start practicing while we confirm.",
        linkHref: "/dashboard",
        linkLabel: "Go to Practice",
      };
    case "failed":
      return {
        icon: "\u274C",
        title: "Payment Failed",
        description:
          "Something went wrong with your payment. Please try again.",
        linkHref: "/pricing",
        linkLabel: "Back to Pricing",
      };
    case "requires_customer_action":
      return {
        icon: "\u2139\uFE0F",
        title: "Action Required",
        description:
          "Your payment requires additional verification. Please check your email or bank for further instructions.",
        linkHref: "/pricing",
        linkLabel: "Back to Pricing",
      };
    default:
      return {
        icon: "\u2753",
        title: "Unknown Status",
        description:
          "We couldn't determine the status of your payment. If you were charged, your access will be updated shortly.",
        linkHref: "/dashboard",
        linkLabel: "Go to Practice",
      };
  }
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-stone-950">
          <div className="text-stone-400">Loading...</div>
        </div>
      }
    >
      <CheckoutStatusContent />
    </Suspense>
  );
}
