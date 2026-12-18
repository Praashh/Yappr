import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";

import { env } from "~/env";
import { captureServerException } from "~/lib/posthog-server";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/context";

/**
 * This wraps the `createTRPCContext` helper and provides the required context for the tRPC API when
 * handling a HTTP request (e.g. when you make requests from Client Components).
 */
const createContext = async (req: NextRequest) => {
  return createTRPCContext({
    headers: req.headers,
  });
};

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createContext(req),
    onError: ({ path, error, ctx }) => {
      if (env.NODE_ENV === "development") {
        console.error(
          `❌ tRPC failed on ${path ?? "<no-path>"}: ${error.message}`,
        );
      }
      if (error.code === "INTERNAL_SERVER_ERROR") {
        void captureServerException(error, ctx?.clerkId ?? undefined, {
          source: "trpc",
          trpcPath: path ?? "<no-path>",
          trpcCode: error.code,
        });
      }
    },
  });

export { handler as GET, handler as POST };
