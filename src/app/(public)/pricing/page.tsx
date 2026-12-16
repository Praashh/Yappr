"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { api } from "~/trpc/react";

const plans = [
  {
    type: "WEEK_PASS" as const,
    name: "Week Pass",
    price: "₹100",
    description: "40 minutes of talk time",
    details: "2,400 seconds · Valid for 7 days",
    highlight: true,
  },
  {
    type: "TOP_UP" as const,
    name: "Top-up",
    price: "₹75",
    description: "30 extra minutes",
    details: "1,800 seconds · Extends your balance",
    highlight: false,
  },
];

export default function PricingPage() {
  const router = useRouter();
  const { isSignedIn } = useAuth();

  const checkoutMutation = api.billing.createCheckout.useMutation({
    onSuccess(data) {
      window.location.href = data.checkoutUrl;
    },
  });

  function handleBuy(type: "WEEK_PASS" | "TOP_UP") {
    if (!isSignedIn) {
      router.push("/sign-in");
      return;
    }
    checkoutMutation.mutate({ type });
  }

  return (
    <div className="min-h-screen bg-ink text-stone-100">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
        <button
          onClick={() => router.back()}
          className="text-sm text-stone-400 transition hover:text-stone-200"
        >
          ← Back
        </button>
        <span className="font-display text-lg font-bold text-pink">Yappr</span>
        <div className="w-12" />
      </header>

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-8">
        <h1 className="mb-2 text-center font-display text-3xl font-bold text-pink">
          Get more talk time
        </h1>
        <p className="mb-10 text-center text-stone-400">
          Every new account gets a free 5-minute trial. Want more? Pick a plan
          below.
        </p>

        <div className="space-y-4">
          {plans.map((plan) => (
            <div
              key={plan.type}
              className={`rounded-2xl p-6 ${
                plan.highlight
                  ? "bg-lip/10 ring-2 ring-lip/40"
                  : "bg-white/5"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-stone-100">
                    {plan.name}
                  </h3>
                  <p className="text-sm text-stone-400">{plan.description}</p>
                  <p className="mt-1 text-xs text-stone-600">{plan.details}</p>
                </div>
                <span className="font-display text-3xl font-bold text-butter">
                  {plan.price}
                </span>
              </div>
              <button
                onClick={() => handleBuy(plan.type)}
                disabled={checkoutMutation.isPending}
                className={`cta mt-4 w-full rounded-full py-2.5 font-semibold transition disabled:opacity-50 ${
                  plan.highlight
                    ? "bg-lip text-white"
                    : "bg-white/10 text-stone-200 hover:bg-white/20"
                }`}
              >
                {checkoutMutation.isPending ? "Redirecting..." : "Buy now"}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-stone-500">
          Test mode: use card{" "}
          <span className="font-mono text-stone-400">4242 4242 4242 4242</span>
          , any future expiry, any CVC.
        </p>
        <p className="mt-2 text-center text-xs text-stone-600">
          Payments processed securely by Stripe. All times stored in seconds.
        </p>
      </main>
    </div>
  );
}
