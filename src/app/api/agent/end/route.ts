import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "~/env";
import { endConversation } from "~/server/end-conversation";
import { db } from "~/server/db";

const bodySchema = z.object({
  conversationId: z.string().min(1),
});

export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${env.AGENT_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const conversation = await db.conversation.findUnique({
    where: { id: parsed.data.conversationId },
  });

  if (!conversation) {
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 },
    );
  }

  await endConversation(parsed.data.conversationId);

  return NextResponse.json({ success: true });
}
