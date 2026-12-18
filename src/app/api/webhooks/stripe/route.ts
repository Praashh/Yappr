import { headers } from "next/headers";
import type Stripe from "stripe";

import { stripe } from "~/lib/payments/stripe";
import { env } from "~/env";
import { db } from "~/server/db";
import {
  captureServerEvent,
  captureServerException,
} from "~/lib/posthog-server";
import {
  WEEK_PASS_SECONDS,
  TOP_UP_SECONDS,
  PASS_DURATION_MS,
} from "~/lib/time";
import type { PaymentType } from "@prisma/client";

function getMeta(session: Stripe.Checkout.Session) {
  const userId = session.metadata?.userId
    ? parseInt(session.metadata.userId, 10)
    : undefined;
  const type = session.metadata?.type as PaymentType | undefined;
  return { userId, type };
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return;

  const meta = getMeta(session);
  if (!meta.userId || !meta.type) {
    console.log("[STRIPE WEBHOOK] Missing metadata, skipping");
    return;
  }

  const paymentType = meta.type;
  const secondsGranted =
    paymentType === "WEEK_PASS" ? WEEK_PASS_SECONDS : TOP_UP_SECONDS;

  try {
    const updatedUser = await db.$transaction(async (tx) => {
      // Insert payment — unique constraint on stripeSessionId prevents double-granting
      await tx.payment.create({
        data: {
          userId: meta.userId!,
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          type: paymentType,
          amount: session.amount_total ?? 0,
          currency: session.currency ?? "inr",
          status: "SUCCEEDED",
          secondsGranted,
        },
      });

      const user = await tx.user.findUniqueOrThrow({
        where: { id: meta.userId! },
      });

      const now = new Date();
      let newExpiry: Date;

      if (paymentType === "WEEK_PASS") {
        // New expiry = max(now, current expiry) + 7 days
        const base =
          user.planExpiresAt && user.planExpiresAt > now
            ? user.planExpiresAt
            : now;
        newExpiry = new Date(base.getTime() + PASS_DURATION_MS);
      } else {
        // TOP_UP: if no active pass, set expiry to now + 7 days; otherwise leave it
        if (!user.planExpiresAt || user.planExpiresAt <= now) {
          newExpiry = new Date(now.getTime() + PASS_DURATION_MS);
        } else {
          newExpiry = user.planExpiresAt;
        }
      }

      return tx.user.update({
        where: { id: meta.userId! },
        data: {
          secondsRemaining: user.secondsRemaining + secondsGranted,
          planExpiresAt: newExpiry,
        },
      });
    });

    await captureServerEvent({
      distinctId: updatedUser.clerkId,
      event: "payment_succeeded",
      properties: {
        planType: paymentType,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "inr",
        secondsGranted,
      },
    });

    console.log(
      `[STRIPE WEBHOOK] Granted ${secondsGranted}s to user ${meta.userId} (${paymentType})`,
    );
  } catch (err: unknown) {
    // Unique constraint violation = duplicate webhook → return without error
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "P2002"
    ) {
      console.log(
        `[STRIPE WEBHOOK] Duplicate session ${session.id}, ignoring`,
      );
      return;
    }
    throw err;
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const headerPayload = await headers();
  const signature = headerPayload.get("stripe-signature");

  if (!signature) {
    return new Response("Missing stripe-signature header", { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error(
      "[STRIPE WEBHOOK] Invalid signature:",
      err instanceof Error ? err.message : err,
    );
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log(
          `[STRIPE WEBHOOK] checkout.session.completed: ${session.id}`,
        );
        await handleCheckoutCompleted(session);
        break;
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log(
          `[STRIPE WEBHOOK] async_payment_succeeded: ${session.id}`,
        );
        await handleCheckoutCompleted(session);
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const meta = getMeta(session);
        console.log(
          `[STRIPE WEBHOOK] async_payment_failed: ${session.id}`,
        );

        if (meta.userId && meta.type) {
          try {
            await db.payment.create({
              data: {
                userId: meta.userId,
                stripeSessionId: session.id,
                stripePaymentIntentId:
                  typeof session.payment_intent === "string"
                    ? session.payment_intent
                    : null,
                type: meta.type,
                amount: session.amount_total ?? 0,
                currency: session.currency ?? "inr",
                status: "FAILED",
                secondsGranted: 0,
              },
            });
          } catch {
            // Duplicate — ignore
          }
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : null;

        console.log(
          `[STRIPE WEBHOOK] charge.refunded: ${charge.id} (pi: ${paymentIntentId})`,
        );

        if (paymentIntentId) {
          await db.payment
            .updateMany({
              where: { stripePaymentIntentId: paymentIntentId },
              data: { status: "REFUNDED" },
            })
            .catch(() => {
              // Payment not found — ignore
            });
        }
        // Not removing minutes on refund
        break;
      }

      default:
        // Return 200 for events we don't handle
        break;
    }
  } catch (error) {
    console.error("[STRIPE WEBHOOK] Error processing event:", error);
    await captureServerException(error, undefined, {
      route: "/api/webhooks/stripe",
      eventType: event.type,
    });
    return new Response("Webhook handler failed", { status: 500 });
  }

  return new Response("OK", { status: 200 });
}
