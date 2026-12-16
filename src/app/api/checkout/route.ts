import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { dodo } from "~/lib/payments/dodo";
import { db } from "~/server/db";

const checkoutBodySchema = z.object({
  productId: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await auth();

  if (!session.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body: unknown = await req.json();
  const parsed = checkoutBodySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const user = await db.user.findUnique({
    where: { clerkId: session.userId },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const origin = new URL(req.url).origin;

  const checkoutSession = await dodo.checkoutSessions.create({
    product_cart: [{ product_id: parsed.data.productId, quantity: 1 }],
    metadata: {
      clerkId: session.userId,
      email: user.email,
    },
    customer: {
      email: user.email,
      name: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email,
    },
    return_url: `${origin}/checkout/success?status={payment_status}`,
  });

  return NextResponse.json({ checkout_url: checkoutSession.checkout_url });
}
