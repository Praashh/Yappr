import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { userRouter } from "~/server/api/routers/user";
import { scenarioRouter } from "~/server/api/routers/scenario";
import { conversationRouter } from "~/server/api/routers/conversation";
import { billingRouter } from "~/server/api/routers/billing";
import { learnRouter } from "~/server/api/routers/learn";
import { translatorRouter } from "~/server/api/routers/translator";

export const appRouter = createTRPCRouter({
  user: userRouter,
  scenario: scenarioRouter,
  conversation: conversationRouter,
  billing: billingRouter,
  learn: learnRouter,
  translator: translatorRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
