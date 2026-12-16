import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { ensureUser } from "~/server/api/ensure-user";

export async function POST() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await ensureUser(userId);
  if (!user) {
    return NextResponse.json(
      { error: "Unable to sync user from Clerk" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, userId: user.id });
}
