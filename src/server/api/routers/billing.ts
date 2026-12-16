import { z } from "zod";
import { TRPCError } from "@trpc/server";

import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { dodo } from "~/lib/payments/dodo";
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

      const productId =
        input.type === "WEEK_PASS"
          ? env.DODO_WEEK_PASS_PRODUCT_ID
          : env.DODO_TOP_UP_PRODUCT_ID;

      const session = await dodo.checkoutSessions.create({
        product_cart: [{ product_id: productId, quantity: 1 }],
        metadata: {
          clerkId: user.clerkId,
          userId: String(user.id),
          type: input.type,
        },
        customer: {
          email: user.email,
          name:
            [user.firstName, user.lastName].filter(Boolean).join(" ") ||
            user.email,
        },
        return_url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/dashboard?payment=success`,
      });

      if (!session.checkout_url) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create checkout session",
        });
      }

      return { checkoutUrl: session.checkout_url };
    }),
});
