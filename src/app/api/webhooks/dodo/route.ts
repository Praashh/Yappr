import { headers } from "next/headers";
import type { Metadata } from "dodopayments/resources/misc";
import type { UnwrapWebhookEvent } from "dodopayments/resources/webhooks/webhooks";

import { dodo } from "~/lib/payments/dodo";
import { db } from "~/server/db";
import {
  WEEK_PASS_SECONDS,
  TOP_UP_SECONDS,
  PASS_DURATION_MS,
} from "~/lib/time";
import type { PaymentType } from "@prisma/client";

function getMeta(metadata: Metadata) {
  return {
    clerkId: typeof metadata.clerkId === "string" ? metadata.clerkId : undefined,
    userId: typeof metadata.userId === "string" ? parseInt(metadata.userId, 10) : undefined,
    type: typeof metadata.type === "string" ? (metadata.type as PaymentType) : undefined,
  };
}

export async function POST(req: Request) {
  const headerPayload = await headers();
  const webhookId = headerPayload.get("webhook-id");
  const webhookSignature = headerPayload.get("webhook-signature");
  const webhookTimestamp = headerPayload.get("webhook-timestamp");

  if (!webhookId || !webhookSignature || !webhookTimestamp) {
    return new Response("Missing webhook headers", { status: 400 });
  }

  const body = await req.text();
  let event: UnwrapWebhookEvent;

  try {
    event = dodo.webhooks.unwrap(body, {
      headers: {
        "webhook-id": webhookId,
        "webhook-signature": webhookSignature,
        "webhook-timestamp": webhookTimestamp,
      },
    });
  } catch {
    console.error("[DODO WEBHOOK] Invalid signature");
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment.succeeded": {
        const { payment_id, metadata, customer, total_amount, currency } =
          event.data;
        const meta = getMeta(metadata);

        console.log(
          `[DODO WEBHOOK] Payment succeeded: ${payment_id} for ${customer.email}`,
        );

        if (!meta.userId || !meta.type) {
          // Legacy payment or missing metadata — just update dodoCustId
          if (meta.clerkId) {
            await db.user.update({
              where: { clerkId: meta.clerkId },
              data: { dodoCustId: customer.customer_id },
            });
          }
          break;
        }

        const paymentType = meta.type;
        const secondsGranted =
          paymentType === "WEEK_PASS" ? WEEK_PASS_SECONDS : TOP_UP_SECONDS;

        try {
          await db.$transaction(async (tx) => {
            // Insert payment — unique constraint on dodoPaymentId prevents double-granting
            await tx.payment.create({
              data: {
                userId: meta.userId!,
                dodoPaymentId: payment_id,
                type: paymentType,
                amount: total_amount,
                currency: currency,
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

            await tx.user.update({
              where: { id: meta.userId! },
              data: {
                secondsRemaining: user.secondsRemaining + secondsGranted,
                planExpiresAt: newExpiry,
                dodoCustId: customer.customer_id,
              },
            });
          });
        } catch (err: unknown) {
          // Unique constraint violation = duplicate webhook → return 200
          if (
            err &&
            typeof err === "object" &&
            "code" in err &&
            (err as { code: string }).code === "P2002"
          ) {
            console.log(
              `[DODO WEBHOOK] Duplicate payment ${payment_id}, ignoring`,
            );
            return new Response("OK", { status: 200 });
          }
          throw err;
        }
        break;
      }

      case "payment.failed": {
        const { payment_id, metadata, customer } = event.data;
        const meta = getMeta(metadata);
        console.log(
          `[DODO WEBHOOK] Payment failed: ${payment_id} for ${customer.email}`,
        );

        if (meta.userId && meta.type) {
          // Record the failed payment (ignore duplicate)
          try {
            await db.payment.create({
              data: {
                userId: meta.userId,
                dodoPaymentId: payment_id,
                type: meta.type,
                amount: event.data.total_amount,
                currency: event.data.currency,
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

      case "payment.refunded" as string: {
        const data = event.data as unknown as Record<string, unknown>;
        const paymentId = data.payment_id as string | undefined;
        console.log(`[DODO WEBHOOK] Payment refunded: ${paymentId}`);

        if (paymentId) {
          await db.payment
            .update({
              where: { dodoPaymentId: paymentId },
              data: { status: "REFUNDED" },
            })
            .catch(() => {
              // Payment not found — ignore
            });
        }
        // Not removing minutes on refund for now
        break;
      }

      case "subscription.active": {
        const { subscription_id, status, metadata, customer, created_at } =
          event.data;
        const meta = getMeta(metadata);

        if (meta.clerkId) {
          await db.user.update({
            where: { clerkId: meta.clerkId },
            data: {
              subscriptionId: subscription_id,
              subscriptionStatus: status,
              subscriptionPlan: "pro",
              subscriptionStartedAt: new Date(created_at),
              subscriptionEndsAt: null,
              dodoCustId: customer.customer_id,
            },
          });
        }
        console.log(
          `[DODO WEBHOOK] Subscription ${subscription_id} active for ${customer.email}`,
        );
        break;
      }

      case "subscription.updated": {
        const { subscription_id, status, metadata, customer } = event.data;
        const meta = getMeta(metadata);

        if (meta.clerkId) {
          await db.user.update({
            where: { clerkId: meta.clerkId },
            data: {
              subscriptionStatus: status,
              dodoCustId: customer.customer_id,
            },
          });
        }
        console.log(
          `[DODO WEBHOOK] Subscription ${subscription_id} updated to ${status}`,
        );
        break;
      }

      case "subscription.cancelled": {
        const { subscription_id, status, metadata, next_billing_date } =
          event.data;
        const meta = getMeta(metadata);

        if (meta.clerkId) {
          await db.user.update({
            where: { clerkId: meta.clerkId },
            data: {
              subscriptionStatus: status,
              subscriptionEndsAt: new Date(next_billing_date),
            },
          });
        }
        console.log(
          `[DODO WEBHOOK] Subscription ${subscription_id} cancelled`,
        );
        break;
      }

      default:
        console.log(`[DODO WEBHOOK] Unhandled event type: ${event.type}`);
    }
  } catch (error) {
    console.error("[DODO WEBHOOK] Error processing event:", error);
    return new Response("Webhook handler failed", { status: 500 });
  }

  return new Response("OK", { status: 200 });
}
