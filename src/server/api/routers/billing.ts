import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { stripe } from "~/lib/payments/stripe";
import { env } from "~/env";

export const billingRouter = createTRPCRouter({
  createCheckout: protectedProcedure
    .input(
      z.object({
        type: z.enum(["WEEK_PASS", "TOP_UP"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { user } = ctx;

      const priceId =
        input.type === "WEEK_PASS"
          ? env.STRIPE_WEEK_PASS_PRICE_ID
          : env.STRIPE_TOP_UP_PRICE_ID;

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ price: priceId, quantity: 1 }],
        client_reference_id: String(user.id),
        metadata: {
          userId: String(user.id),
          type: input.type,
        },
        success_url: `${env.NEXT_PUBLIC_APP_URL}/dashboard?paid=1`,
        cancel_url: `${env.NEXT_PUBLIC_APP_URL}/pricing`,
      });

      if (!session.url) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create checkout session",
        });
      }

      return { checkoutUrl: session.url };
    }),
});
