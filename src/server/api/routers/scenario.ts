import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { getPublicScenarios } from "~/lib/scenarios";

export const scenarioRouter = createTRPCRouter({
  list: publicProcedure.query(() => {
    return getPublicScenarios();
  }),
});
