import Stripe from "stripe";
import { env } from "~/env";

const createStripeClient = () =>
  new Stripe(env.STRIPE_SECRET_KEY);

const globalForStripe = globalThis as unknown as {
  stripe: Stripe | undefined;
};

export const stripe = globalForStripe.stripe ?? createStripeClient();

if (process.env.NODE_ENV !== "production") globalForStripe.stripe = stripe;
