"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "~/trpc/react";
import { captureClientEvent } from "~/lib/posthog-client";
import { PLANS } from "~/lib/plans";

export type PaywallReason =
  | "trial_ended"
  | "out_of_minutes"
  | "plan_expired"
  | "low_balance";

const COPY: Record<PaywallReason, { headline: string; subtext: string }> = {
  trial_ended: {
    headline:
      "Your free 5 minutes are up \u2014 and you were just getting good.",
    subtext:
      "Unlock 40 more minutes to keep practising every scenario with live AI feedback.",
  },
  out_of_minutes: {
    headline: "You\u2019ve used all your minutes this week.",
    subtext: "Top up now so you can jump right back in.",
  },
  plan_expired: {
    headline: "Your Week Pass has expired.",
    subtext:
      "Get another week of practice \u2014 all scenarios, score cards, and conversation history.",
  },
  low_balance: {
    headline: "Running low \u2014 top up so you don\u2019t get cut off.",
    subtext: "Add more minutes and keep practising without interruption.",
  },
};

/** Whether the user has an active Week Pass (so Top-up is the main CTA). */
function hasActivePass(reason: PaywallReason) {
  return reason === "out_of_minutes" || reason === "low_balance";
}

export function Paywall({
  reason,
  onClose,
}: {
  reason: PaywallReason;
  onClose: () => void;
}) {
  const copy = COPY[reason];
  const backdropRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  const checkoutMutation = api.billing.createCheckout.useMutation({
    onSuccess(data) {
      window.location.href = data.checkoutUrl;
    },
    onError() {
      setError("Something went wrong. Please try again.");
    },
  });

  useEffect(() => {
    const key = `paywall_viewed:${reason}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // sessionStorage unavailable — still fire the event
    }
    captureClientEvent("paywall_viewed", { reason });
  }, [reason]);

  function handleBuy(type: "WEEK_PASS" | "TOP_UP") {
    setError(null);
    captureClientEvent("checkout_started", { planType: type, reason });
    checkoutMutation.mutate({ type });
  }

  // Close on backdrop click
  function handleBackdropClick(e: React.MouseEvent) {
    if (e.target === backdropRef.current) onClose();
  }

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const showTopUpAsPrimary = hasActivePass(reason);
  const wp = PLANS.WEEK_PASS;
  const tu = PLANS.TOP_UP;

  return (
    <div
      ref={backdropRef}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-ink p-6 pb-8 shadow-2xl sm:rounded-3xl sm:p-8">
        {/* Header */}
        <h2 className="mb-2 font-display text-xl font-bold text-pink">
          {copy.headline}
        </h2>
        <p className="mb-6 text-sm text-stone-400">{copy.subtext}</p>

        {/* Primary plan */}
        {showTopUpAsPrimary ? (
          <>
            <TopUpCard onBuy={() => handleBuy("TOP_UP")} isPending={checkoutMutation.isPending} />
            <div className="my-4 border-t border-white/10" />
            <WeekPassCard
              onBuy={() => handleBuy("WEEK_PASS")}
              isPending={checkoutMutation.isPending}
              secondary
            />
          </>
        ) : (
          <>
            <WeekPassCard
              onBuy={() => handleBuy("WEEK_PASS")}
              isPending={checkoutMutation.isPending}
            />
            <div className="my-4 border-t border-white/10" />
            <TopUpCard onBuy={() => handleBuy("TOP_UP")} isPending={checkoutMutation.isPending} secondary />
          </>
        )}

        {/* Error */}
        {error && (
          <p className="mt-3 text-center text-sm text-lip">{error}</p>
        )}

        {/* Test mode note */}
        <p className="mt-5 text-center text-xs text-stone-600">
          Test mode: pay with card{" "}
          <span className="font-mono text-stone-500">
            4242 4242 4242 4242
          </span>
          , any future date, any CVC.
        </p>

        {/* Maybe later */}
        <button
          onClick={onClose}
          className="mt-4 block w-full text-center text-sm text-stone-500 transition hover:text-stone-300"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function WeekPassCard({
  onBuy,
  isPending,
  secondary,
}: {
  onBuy: () => void;
  isPending: boolean;
  secondary?: boolean;
}) {
  const wp = PLANS.WEEK_PASS;

  if (secondary) {
    return (
      <div className="rounded-xl bg-white/5 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-stone-200">{wp.label}</p>
            <p className="text-xs text-stone-500">
              {wp.minutes} min · 7 days
            </p>
          </div>
          <button
            onClick={onBuy}
            disabled={isPending}
            className="cta rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-stone-200 transition hover:bg-white/20 disabled:opacity-50"
          >
            {isPending ? "..." : `${wp.priceLabel}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-lip/10 p-5 ring-2 ring-lip/40">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-stone-100">{wp.label}</h3>
          <p className="text-sm text-stone-400">
            {wp.minutes} minutes · Valid for 7 days
          </p>
        </div>
        <span className="font-display text-3xl font-bold text-butter">
          {wp.priceLabel}
        </span>
      </div>

      <ul className="mb-4 space-y-1.5">
        {wp.benefits.map((b) => (
          <li key={b} className="flex items-start gap-2 text-sm text-stone-300">
            <span className="mt-0.5 text-butter">&#10003;</span>
            {b}
          </li>
        ))}
      </ul>

      <button
        onClick={onBuy}
        disabled={isPending}
        className="cta w-full rounded-full bg-lip py-3 font-semibold text-white transition disabled:opacity-50"
      >
        {isPending ? "Opening checkout..." : `Get ${wp.minutes} minutes for ${wp.priceLabel}`}
      </button>
    </div>
  );
}

function TopUpCard({
  onBuy,
  isPending,
  secondary,
}: {
  onBuy: () => void;
  isPending: boolean;
  secondary?: boolean;
}) {
  const tu = PLANS.TOP_UP;

  if (secondary) {
    return (
      <div className="rounded-xl bg-white/5 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-stone-200">{tu.label}</p>
            <p className="text-xs text-stone-500">
              +{tu.minutes} extra minutes
            </p>
          </div>
          <button
            onClick={onBuy}
            disabled={isPending}
            className="cta rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-stone-200 transition hover:bg-white/20 disabled:opacity-50"
          >
            {isPending ? "..." : `${tu.priceLabel}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-lip/10 p-5 ring-2 ring-lip/40">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-stone-100">{tu.label}</h3>
          <p className="text-sm text-stone-400">
            +{tu.minutes} extra minutes of talk time
          </p>
        </div>
        <span className="font-display text-3xl font-bold text-butter">
          {tu.priceLabel}
        </span>
      </div>

      <button
        onClick={onBuy}
        disabled={isPending}
        className="cta w-full rounded-full bg-lip py-3 font-semibold text-white transition disabled:opacity-50"
      >
        {isPending ? "Opening checkout..." : `Add ${tu.minutes} minutes for ${tu.priceLabel}`}
      </button>
    </div>
  );
}
