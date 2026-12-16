import "server-only";

import { auth } from "@clerk/nextjs/server";
import { db } from "~/server/db";
import type { TRPCContext } from "./trpc";

export const createTRPCContext = async (opts: {
  headers: Headers;
}): Promise<TRPCContext> => {
  const session = await auth();

  return {
    db,
    clerkId: session.userId,
    ...opts,
  };
};
