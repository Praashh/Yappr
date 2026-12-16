import "server-only";

import { db } from "~/server/db";
import type { TRPCContext } from "./trpc";

export const createTRPCContext = async (opts: {
  headers: Headers;
}): Promise<TRPCContext> => {
  return {
    db,
    ...opts,
  };
};
