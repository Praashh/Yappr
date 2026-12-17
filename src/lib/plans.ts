/** Single source of truth for plan config — shared by paywall, pricing, and landing. */

/** Live Translator uses minutes at this rate (1 real second = 1.5 seconds deducted). */
export const TRANSLATOR_RATE = 1.5;

export const PLANS = {
  FREE_TRIAL: {
    label: "Free Trial",
    seconds: 300,
    minutes: 5,
    price: null,
    priceLabel: "Free",
    checkoutType: null,
  },
  WEEK_PASS: {
    label: "Week Pass",
    seconds: 2400,
    minutes: 40,
    price: 100,
    priceLabel: "\u20B9100",
    checkoutType: "WEEK_PASS" as const,
    benefits: [
      "40 minutes of Speaking Coach + Live Translator",
      "Learn a new language step by step or practice everyday situations",
      "A score card and coaching tips after every conversation",
      "Full conversation history",
      "One-time payment, no subscription, nothing auto-renews",
    ],
  },
  TOP_UP: {
    label: "Top-up",
    seconds: 1800,
    minutes: 30,
    price: 75,
    priceLabel: "\u20B975",
    checkoutType: "TOP_UP" as const,
  },
} as const;

export type PlanType = keyof typeof PLANS;
