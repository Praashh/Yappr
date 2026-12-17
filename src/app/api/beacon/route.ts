import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "~/server/db";
import { TRANSLATOR_RATE } from "~/lib/plans";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as { type?: string; sessionId?: string };

    if (body.type === "translator_end" && body.sessionId) {
      const user = await db.user.findUnique({
        where: { clerkId: session.userId },
      });
      if (!user) return NextResponse.json({ ok: true });

      const now = new Date();

      const updated = await db.translationSession.updateMany({
        where: {
          id: body.sessionId,
          userId: user.id,
          status: "ACTIVE",
        },
        data: { status: "ENDED", endedAt: now },
      });

      if (updated.count === 0) return NextResponse.json({ ok: true });

      const ts = await db.translationSession.findUnique({
        where: { id: body.sessionId },
      });
      if (!ts) return NextResponse.json({ ok: true });

      const durationSeconds = Math.max(
        0,
        Math.floor((now.getTime() - ts.startedAt.getTime()) / 1000),
      );
      const secondsToDeduct = Math.min(
        Math.ceil(durationSeconds * TRANSLATOR_RATE),
        user.secondsRemaining,
      );

      await db.$transaction([
        db.translationSession.update({
          where: { id: body.sessionId },
          data: { durationSeconds },
        }),
        db.user.update({
          where: { id: user.id },
          data: {
            secondsRemaining: Math.max(0, user.secondsRemaining - secondsToDeduct),
          },
        }),
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
