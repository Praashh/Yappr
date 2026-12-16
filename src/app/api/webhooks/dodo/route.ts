import { headers } from "next/headers";
import type { Metadata } from "dodopayments/resources/misc";
import type { UnwrapWebhookEvent } from "dodopayments/resources/webhooks/webhooks";

import { dodo } from "~/lib/payments/dodo";
import { db } from "~/server/db";

function getClerkId(metadata: Metadata): string | undefined {
  const val = metadata.clerkId;
  return typeof val === "string" ? val : undefined;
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
        const { metadata, customer } = event.data;
        const clerkId = getClerkId(metadata);
        console.log(
          `[DODO WEBHOOK] Payment succeeded for customer ${customer.email}`,
        );

        if (clerkId) {
          await db.user.update({
            where: { clerkId },
            data: { dodoCustId: customer.customer_id },
          });
        }
        break;
      }

      case "payment.failed": {
        const { customer } = event.data;
        console.log(
          `[DODO WEBHOOK] Payment failed for customer ${customer.email}`,
        );
        break;
      }

      case "subscription.active": {
        const { subscription_id, status, metadata, customer, created_at } =
          event.data;
        const clerkId = getClerkId(metadata);

        if (clerkId) {
          await db.user.update({
            where: { clerkId },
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
        const clerkId = getClerkId(metadata);

        if (clerkId) {
          await db.user.update({
            where: { clerkId },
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
        const clerkId = getClerkId(metadata);

        if (clerkId) {
          await db.user.update({
            where: { clerkId },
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
